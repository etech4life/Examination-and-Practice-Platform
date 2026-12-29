// Starter question bank for the six DTS programmes (see seed/setupDtsQuestions.js).
// Topic keys match the module topics created by seed/setupDts.js.

const mcq = (topic, difficulty, prompt, options, correctAnswer, explanation, marks = 1) => ({
  type: 'mcq',
  topic,
  difficulty,
  prompt,
  options: options.map((text, index) => ({ key: 'ABCD'[index], text })),
  correctAnswer,
  explanation,
  marks,
});

const tf = (topic, difficulty, prompt, correct, explanation, marks = 1) => ({
  type: 'truefalse',
  topic,
  difficulty,
  prompt,
  options: [
    { key: 'true', text: 'True' },
    { key: 'false', text: 'False' },
  ],
  correctAnswer: correct ? 'true' : 'false',
  explanation,
  marks,
});

export const dtsQuestions = {
  DTS101: [
    mcq('gmail', 'easy', 'In Gmail, which field sends a copy to someone without the other recipients seeing their address?', ['To', 'Cc', 'Bcc', 'Subject'], 'C', 'Bcc (blind carbon copy) hides that recipient from everyone else.'),
    mcq('gmail', 'easy', 'Where does Gmail usually put suspicious or unwanted emails?', ['Sent', 'Drafts', 'Spam', 'Starred'], 'C', 'Gmail filters suspected junk and phishing into the Spam folder.'),
    tf('gmail', 'easy', 'An email you have not finished writing is saved automatically in Drafts.', true, 'Gmail saves unfinished messages in Drafts as you type.'),
    mcq('drive', 'easy', 'How much free storage does a personal Google account include, shared across Gmail, Drive and Photos?', ['5 GB', '15 GB', '50 GB', '100 GB'], 'B', 'Every personal Google account includes 15 GB of free storage.'),
    mcq('drive', 'medium', 'You want a classmate to read a Google Doc but not change it. Which sharing role do you give?', ['Editor', 'Commenter', 'Viewer', 'Owner'], 'C', 'Viewers can open and read the file but cannot edit or comment.'),
    tf('drive', 'medium', 'Anyone who has a Drive link set to "Anyone with the link" can open the file without being added by name.', true, 'That setting lets anyone holding the link open the file.'),
    mcq('docs', 'easy', 'Which Google app is used to build a registration form or survey that collects answers?', ['Google Sheets', 'Google Forms', 'Google Slides', 'Google Keep'], 'B', 'Google Forms builds forms and quizzes; answers can be sent to Sheets.'),
    mcq('docs', 'medium', 'In Google Sheets, which formula adds the numbers in cells A1 to A10?', ['=ADD(A1:A10)', '=SUM(A1:A10)', '=TOTAL(A1,A10)', '=COUNT(A1:A10)'], 'B', 'SUM adds a range; COUNT only counts how many cells hold numbers.'),
  ],
  DTS102: [
    mcq('word', 'easy', 'Which keyboard shortcut saves a document in Microsoft Word?', ['Ctrl + P', 'Ctrl + S', 'Ctrl + C', 'Ctrl + Z'], 'B', 'Ctrl + S saves; Ctrl + P prints, Ctrl + C copies and Ctrl + Z undoes.'),
    mcq('word', 'medium', 'In Word, which feature creates a table of contents automatically?', ['Text boxes', 'Headings styles', 'Page borders', 'Word count'], 'B', 'A table of contents is built from text formatted with Heading styles.'),
    tf('word', 'easy', 'Ctrl + Z undoes the last action in Microsoft Word.', true, 'Ctrl + Z is Undo in Word and most programs.'),
    mcq('excel', 'easy', 'In Excel, what is the name of the box where a row and a column meet, such as B3?', ['Sheet', 'Cell', 'Range', 'Tab'], 'B', 'Each intersection of a row and a column is a cell, named by its column letter and row number.'),
    mcq('excel', 'medium', 'Which Excel formula gives the average of cells C2 to C20?', ['=MEAN(C2:C20)', '=AVERAGE(C2:C20)', '=AVG(C2,C20)', '=SUM(C2:C20)/2'], 'B', 'AVERAGE returns the arithmetic mean of a range.'),
    mcq('excel', 'medium', 'Every Excel formula must start with which character?', ['#', '=', '@', '$'], 'B', 'Typing = tells Excel the cell contains a formula.'),
    mcq('powerpoint', 'easy', 'In PowerPoint, which key starts the slide show from the first slide?', ['F1', 'F5', 'F7', 'F12'], 'B', 'F5 starts the presentation from the beginning; Shift + F5 starts from the current slide.'),
    tf('powerpoint', 'easy', 'A transition is an effect that plays when moving from one slide to the next.', true, 'Transitions apply between slides; animations apply to objects on a slide.'),
  ],
  DTS103: [
    mcq('cv', 'easy', 'What is the main purpose of a CV?', ['To list your friends', 'To summarise your education, skills and experience for employers', 'To ask for a salary increase', 'To describe the company you want to join'], 'B', 'A CV presents your qualifications so an employer can judge if you fit the job.'),
    mcq('cv', 'medium', 'Which email address is best to put on a job application?', ['coolboy2000@mail.com', 'jean.uwase@gmail.com', 'partyqueen@mail.com', 'xyz123abc@mail.com'], 'B', 'A simple address with your name looks professional.'),
    tf('cv', 'easy', 'A cover letter should be adapted to each job you apply for.', true, 'Tailoring the letter shows the employer you understand the role.'),
    mcq('portals', 'easy', 'Before you upload your CV to a job portal, which file format keeps your layout the same on any computer?', ['.exe', '.pdf', '.mp3', '.zip'], 'B', 'A PDF keeps fonts and layout fixed on every device.'),
    mcq('portals', 'medium', 'What should you do first when you find a job advert online?', ['Apply without reading', 'Read the requirements and deadline carefully', 'Send money to the employer', 'Share your password with the recruiter'], 'B', 'Check you meet the requirements and apply before the deadline.'),
    mcq('safety', 'medium', 'A "recruiter" asks you to pay a fee before you can get an interview. What is this most likely to be?', ['A normal step', 'A job scam', 'A tax payment', 'A training bonus'], 'B', 'Genuine employers do not ask candidates to pay for interviews or jobs.'),
    tf('safety', 'easy', 'It is safe to share your email password with a recruiter so they can send your application for you.', false, 'Never share passwords; no genuine recruiter needs them.'),
    mcq('safety', 'medium', 'Which website address is safest for entering personal details?', ['http://jobs-apply.example', 'https://www.mifotra.gov.rw', 'A link from an unknown SMS', 'A shortened link from a stranger'], 'B', 'Prefer official sites that use https and a known domain.'),
  ],
  DTS201: [
    mcq('photo', 'easy', 'What does "cropping" a photo do?', ['Changes its colours', 'Removes unwanted outer parts of the picture', 'Adds music', 'Makes it a video'], 'B', 'Cropping trims the edges to improve framing or remove distractions.'),
    mcq('photo', 'medium', 'In photo editing, increasing the brightness makes the image…', ['Darker', 'Lighter', 'Smaller', 'Blurred'], 'B', 'Brightness raises or lowers how light the whole image looks.'),
    tf('photo', 'medium', 'Working on a copy of a photo protects the original file from unwanted changes.', true, 'Keeping the original lets you start again if an edit goes wrong.'),
    mcq('video', 'easy', 'In video editing, what is the "timeline"?', ['The place where clips are arranged in order', 'The list of saved files', 'The camera settings', 'The video resolution'], 'A', 'Clips, music and titles are placed and trimmed on the timeline.'),
    mcq('video', 'medium', 'Removing the unwanted start and end of a video clip is called…', ['Rendering', 'Trimming', 'Zooming', 'Exporting'], 'B', 'Trimming shortens a clip by cutting its start or end.'),
    tf('video', 'easy', 'Background music can be added on a separate audio track in most video editors.', true, 'Editors keep audio on its own track so it can be adjusted independently.'),
    mcq('export', 'medium', 'Which file format is the most common for sharing finished videos online?', ['.mp4', '.docx', '.psd', '.txt'], 'A', 'MP4 plays on almost every phone, computer and website.'),
    mcq('export', 'medium', 'A video exported at 1920 × 1080 pixels is known as…', ['SD (480p)', 'HD (720p)', 'Full HD (1080p)', '4K'], 'C', '1920 × 1080 is Full HD, also called 1080p.'),
  ],
  DTS202: [
    mcq('hardware', 'easy', 'Which part is often called the "brain" of the computer?', ['RAM', 'CPU', 'Hard disk', 'Monitor'], 'B', 'The CPU (processor) carries out the instructions of programs.'),
    mcq('hardware', 'medium', 'Which memory loses its contents when the computer is switched off?', ['Hard disk', 'SSD', 'RAM', 'USB flash drive'], 'C', 'RAM is volatile: it only holds data while powered.'),
    tf('hardware', 'easy', 'A keyboard and a mouse are input devices.', true, 'Input devices send data into the computer.'),
    mcq('os', 'easy', 'Which of these is an operating system?', ['Microsoft Word', 'Windows', 'Google Chrome', 'Excel'], 'B', 'Windows manages the hardware and runs other programs; the rest are applications.'),
    mcq('os', 'medium', 'Why should you install operating system updates regularly?', ['They delete your files', 'They fix security problems and bugs', 'They slow the computer on purpose', 'They remove the internet'], 'B', 'Updates patch security holes and fix errors.'),
    mcq('troubleshooting', 'easy', 'A program has frozen and does not respond. What is the safest first step?', ['Open the computer case', 'Close the program with Task Manager', 'Format the hard disk', 'Pour water on the keyboard'], 'B', 'Ending the frozen task in Task Manager usually solves it without risk.'),
    tf('troubleshooting', 'medium', 'Dust building up inside a computer can make it overheat.', true, 'Dust blocks airflow and fans, so parts run hotter.'),
    mcq('troubleshooting', 'medium', 'What protects a computer from losing work during a sudden power cut?', ['A larger monitor', 'A UPS (uninterruptible power supply)', 'A faster mouse', 'More wallpapers'], 'B', 'A UPS gives battery power long enough to save work and shut down safely.'),
  ],
  DTS203: [
    mcq('principles', 'easy', 'In design, "contrast" means…', ['Using elements that look the same', 'Making differences, such as dark on light, to draw attention', 'Removing all colour', 'Using only one font size'], 'B', 'Contrast separates elements and guides the eye to what matters.'),
    mcq('principles', 'medium', 'Which colour mode is used for designs shown on screens?', ['CMYK', 'RGB', 'Pantone', 'Grayscale only'], 'B', 'Screens mix red, green and blue light; CMYK is for printing.'),
    tf('principles', 'medium', 'Leaving empty "white space" around elements makes a design easier to read.', true, 'White space reduces clutter and groups related items.'),
    mcq('layout', 'easy', 'Which font style is usually easiest to read in a long block of text on a poster?', ['Decorative script', 'A clear sans-serif or serif font', 'All capital letters', 'Several fonts mixed together'], 'B', 'Simple, consistent fonts keep text readable.'),
    mcq('layout', 'medium', 'Making the title of a poster the largest and boldest text creates…', ['Visual hierarchy', 'Pixelation', 'Compression', 'A watermark'], 'A', 'Hierarchy shows readers what to look at first.'),
    mcq('branding', 'medium', 'Which file format keeps a logo sharp at any size?', ['JPG', 'PNG', 'SVG (vector)', 'GIF'], 'C', 'Vector formats such as SVG scale without losing quality.'),
    tf('branding', 'easy', 'A good logo should still be recognisable when it is printed small.', true, 'Logos appear on business cards and icons, so they must work small.'),
    mcq('branding', 'medium', 'Which file format supports a transparent background for placing a logo on any colour?', ['JPG', 'PNG', 'BMP', 'DOCX'], 'B', 'PNG supports transparency; JPG does not.'),
  ],
};
