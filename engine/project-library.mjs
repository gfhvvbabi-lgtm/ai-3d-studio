export const libraryKey = 'ai-3d-studio.projects.v1';
export const legacyKey = 'ai-3d-studio.modeling.v1';

function projectName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > 60) throw new Error('Gebruik een projectnaam van 1 tot 60 tekens.');
  return name;
}

export function createProjectLibrary(storage, parseModel) {
  const makeProject = (name, objects) => ({id: globalThis.crypto.randomUUID(), name, objects});
  let stored = storage.getItem(libraryKey);
  let library;
  if (stored) {
    library = JSON.parse(stored);
    if (library?.version !== 1 || !Array.isArray(library.projects) ||
        !library.projects.length || library.projects.length > 30) {
      throw new Error('Ongeldige projectbibliotheek');
    }
    const ids = new Set();
    for (const project of library.projects) {
      if (!project || typeof project.id !== 'string' || ids.has(project.id)) {
        throw new Error('Ongeldig project in bibliotheek');
      }
      ids.add(project.id);
      projectName(project.name);
      project.objects = parseModel({version: 1, objects: project.objects});
    }
    if (!ids.has(library.active)) throw new Error('Actief project ontbreekt');
  } else {
    const legacy = storage.getItem(legacyKey);
    const starter = makeProject(legacy ? 'Bestaand ontwerp' : 'Mijn eerste ontwerp',
      legacy ? parseModel(JSON.parse(legacy)) : []);
    library = {version: 1, active: starter.id, projects: [starter]};
  }

  const current = () => library.projects.find(project => project.id === library.active);
  function commit(active, projects) {
    const next = {version: 1, active, projects};
    if (storage.getItem(libraryKey) !== stored) {
      throw new Error('De bibliotheek is gewijzigd in een ander tabblad. Download je ontwerp en herlaad de studio.');
    }
    const encoded = JSON.stringify(next);
    if (encoded !== stored) storage.setItem(libraryKey, encoded);
    stored = encoded;
    library = next;
  }
  return {
    active() { return structuredClone(current()); },
    get(id) { return structuredClone(library.projects.find(project => project.id === id)); },
    activeInfo() { const {id, name} = current(); return {id, name}; },
    list() { return library.projects.map(({id,name,objects}) => ({id,name,count:objects.length})); },
    save(objects) {
      commit(library.active, library.projects.map(project =>
        project.id === library.active ? {...project, objects} : project));
    },
    open(id) {
      if (!library.projects.some(project => project.id === id)) throw new Error('Project niet gevonden');
      commit(id, library.projects);
    },
    create(name, objects = []) {
      if (library.projects.length >= 30) throw new Error('Maximaal 30 lokale projecten.');
      const project = makeProject(projectName(name), objects);
      commit(project.id, [...library.projects, project]);
    },
    rename(name) {
      const updated = projectName(name);
      commit(library.active, library.projects.map(project =>
        project.id === library.active ? {...project, name:updated} : project));
    },
    remove() {
      const projects = library.projects.filter(project => project.id !== library.active);
      if (!projects.length) projects.push(makeProject('Mijn eerste ontwerp', []));
      commit(projects[0].id, projects);
    },
  };
}
