export function isProjectJSON(file) {
  const type = String(file.type || '').split(';')[0].toLowerCase();
  return /\.json$/i.test(file.name || '') || type === 'application/json' || type === 'text/json' || type.endsWith('+json');
}

export function parseStudioProjectJSON(text) {
  let project;
  try { project = JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw Error('This JSON file could not be read. Choose the file downloaded with Save project in Map Studio or Video Studio.'); }
  if (!project || typeof project !== 'object' || !['map','frameflow-video'].includes(project.kind)) {
    throw Error('This JSON is not a Map Studio or Video Studio project. Use Save project in the studio to create a compatible file.');
  }
  return project;
}

export async function readStudioProjectFile(file) {
  if (!isProjectJSON(file)) throw Error('Choose a saved Map Studio or Video Studio JSON project.');
  if (file.size > 20e6) throw Error('This project file is larger than 20 MB. Choose a smaller project backup.');
  return parseStudioProjectJSON(await file.text());
}
