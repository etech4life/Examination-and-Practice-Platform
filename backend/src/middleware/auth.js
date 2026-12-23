import jwt from 'jsonwebtoken';
import { Student } from '../models/Student.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';
import { getInstitution } from '../services/institutionService.js';

export async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new ApiError(401, 'Authentication required. Please sign in with your registration number.');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      throw new ApiError(401, 'Your session is invalid or has expired. Please sign in again.');
    }

    // Purpose-scoped tokens (e.g. password reset) are never session tokens.
    if (payload.purpose) {
      throw new ApiError(401, 'Your session is invalid or has expired. Please sign in again.');
    }

    const student = await Student.findById(payload.sub);
    if (!student) {
      throw new ApiError(401, 'Student record no longer exists.');
    }

    if (payload.v !== student.tokenVersion) {
      throw new ApiError(
        401,
        'This registration number was used to sign in on another device. Your previous session was locked.',
        { code: 'SESSION_LOCKED' }
      );
    }

    if (student.enrollmentStatus !== 'active') {
      throw new ApiError(403, 'Your enrollment is not active.');
    }

    // Everyone except the platform super-admin belongs to a school, and a
    // suspended school locks out all of its users at once.
    if (student.role !== 'superadmin') {
      const institution = await getInstitution(student.institution);
      if (!institution) throw new ApiError(401, 'Your school is no longer registered on the platform.');
      if (institution.status !== 'active') {
        throw new ApiError(403, `${institution.name} is not currently active on the platform.`, { code: 'INSTITUTION_SUSPENDED' });
      }
      req.institution = institution;
    }

    req.student = student;
    req.auth = payload;
    next();
  } catch (error) {
    next(error);
  }
}

// Role-based authorization. Must run after `authenticate`; checks the role
// from the database record (not the JWT payload) so revoked or altered
// roles take effect immediately.
export function requireRole(...roles) {
  if (!roles.length) throw new Error('requireRole requires at least one role.');
  return (req, _res, next) => {
    const role = req.student?.role;
    if (!role) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    if (!roles.includes(role)) {
      return next(
        new ApiError(403, 'You do not have permission to access this resource.', {
          code: 'FORBIDDEN_ROLE',
          requiredRoles: roles,
        })
      );
    }
    next();
  };
}
