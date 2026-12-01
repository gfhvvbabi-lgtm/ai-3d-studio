const app = document.body;
const get = id => document.getElementById(id);
const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

function makeTabs(definitions, className, label) {
  const nav = element('div',className);
  nav.setAttribute('role','tablist');
  nav.setAttribute('aria-label',label);
  const items = definitions.map(([id,title,panel]) => {
    const button = element('button','workspace-tab',title);
    button.type = 'button';
    button.id = id + '-tab';
    button.setAttribute('role','tab');
    button.setAttribute('aria-controls',id);
    panel.id = id;
    panel.setAttribute('role','tabpanel');
    panel.setAttribute('aria-labelledby',button.id);
    nav.append(button);
    return {id,panel,button};
  });
  let active;
  function show(id, focus = false) {
    const selected = items.find(item=>item.id===id && !item.button.hidden) ??
      items.find(item=>!item.button.hidden);
    if (!selected) return;
    active = selected.id;
    for (const item of items) {
      const current = item===selected;
      item.panel.hidden = !current;
      item.button.tabIndex = current ? 0 : -1;
      item.button.setAttribute('aria-selected',String(current));
    }
    if (focus) selected.button.focus();
  }
  for(const item of items) item.button.onclick = () => show(item.id);
  nav.onkeydown = event => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    const available=items.filter(item=>!item.button.hidden);
    const index=available.findIndex(item=>item.id===active);
    const next=event.key==='Home'?0:event.key==='End'?available.length-1:
      (index+(event.key==='ArrowRight'?1:-1)+available.length)%available.length;
    event.preventDefault();
    show(available[next].id,true);
  };
  return {nav, show, hide(id,hidden) {items.find(item=>item.id===id).button.hidden=hidden;}};
}

export function mountWorkspace() {
  const style = element('link');
  style.rel = 'stylesheet';
  style.href = new URL('./workspace.css?v=workspace1',import.meta.url);
  document.head.append(style);
  const viewport=get('view');
  const controls=get('reset').parentElement;
  const panelSource=document.querySelector('.panels');
  const status=get('status');
  const top=document.querySelector('header');
  const project=get('project');
  const metrics=document.querySelector('.metrics');
  const quality=get('quality');
  const projectRow=project.parentElement;
  projectRow.remove();
  top.append(project);
  top.querySelector('small')?.remove();

  const viewSide=element('section','workspace-view');
  viewport.before(viewSide);
  viewSide.append(viewport,controls);
  const workSide=element('section','workspace-dock');
  panelSource.before(workSide);
  const workspace=element('main','workspace');
  viewSide.before(workspace);
  workspace.append(viewSide,workSide);

  const work=element('div','workspace-pane');
  const inspector=element('div','workspace-pane');
  const motion=element('div','workspace-pane');
  const files=element('div','workspace-pane');
  const display=element('div','workspace-pane');
  const inspect=get('inspect');
  inspect.open=true;
  inspector.append(inspect);
  const animation=get('anim').closest('details');
  animation.open=true;
  motion.append(animation);
  for(const id of ['level-play','garden-start']) {
    const play=get(id);
    const summary=play.closest('details').querySelector('summary');
    summary.after(play);
    if (id === 'level-play') play.after(get('level-pause'),get('level-restart'),get('level-sound'));
  }
  work.append(...panelSource.children);
  panelSource.remove();

  files.append(element('h2','workspace-heading','Importeren en exporteren'));
  const exchange=element('div','line');
  for(const id of ['import','model-file','export']) exchange.append(get(id));
  files.append(exchange);
  display.append(element('h2','workspace-heading','Weergave'));
  const renderControls=element('div','line');
  renderControls.append(quality,get('light'),get('cinema'),get('grid'));
  display.append(renderControls,metrics);

  const tabs=makeTabs([
    ['studio-work','Werkruimte',work],['studio-inspector','Objecten',inspector],
    ['studio-motion','Animatie',motion],['studio-files','Bestanden',files],
    ['studio-display','Beeld',display],
  ],'workspace-tabs','Studiogereedschap');
  workSide.append(tabs.nav,work,inspector,motion,files,display);

  const focus=element('button','workspace-focus','Volledig beeld');
  focus.type='button';
  focus.setAttribute('aria-pressed','false');
  function setFocus(active) {
    app.classList.toggle('workspace-wide',active);
    focus.setAttribute('aria-pressed',String(active));
    focus.textContent=active?'Toon gereedschap':'Volledig beeld';
  }
  focus.onclick=()=>setFocus(!app.classList.contains('workspace-wide'));
  controls.append(focus);
  status.classList.add('workspace-status');

  const model=get('modeling');
  const modelFiles=element('div','model-work-pane');
  const create=element('div','model-work-pane');
  const edit=element('div','model-work-pane');
  const present=element('div','model-work-pane');
  modelFiles.append(get('model-project-actions'),get('model-project-status'));
  const saveLine=element('div','line');
  for(const id of ['model-open','model-save','model-project-file']) saveLine.append(get(id));
  modelFiles.append(saveLine);
  create.append(get('model-shape').closest('.line'),get('model-template').closest('.line'),get('model-outline-panel'));
  edit.append(get('model-gizmo').closest('.line'),get('model-undo').closest('.line'),
    get('model-search').closest('.line'),get('model-fields'));
  present.append(get('model-lighting').closest('.line'),get('model-angle').closest('.line'),
    get('model-turntable').closest('.line'));
  const modelTabs=makeTabs([
    ['designer-projects','Ontwerpen',modelFiles],['designer-create','Maken',create],
    ['designer-edit','Bewerken',edit],['designer-present','Presentatie',present],
  ],'workspace-subtabs','Modelleerwerkruimte');
  model.append(modelTabs.nav,modelFiles,create,edit,present);
  const objectFields=get('model-fields');
  const fold = (title, open, rows) => {
    const section=element('details','workspace-object-group');
    section.open=open;
    section.append(element('summary',null,title),...rows);
    objectFields.append(section);
  };
  const labels = ids => {
    const row=element('div','line');
    for (const id of ids) row.append(get(id).closest('label'));
    return row;
  };
  const transformRows = ['model-position-x','model-rotation-x','model-scale-x'].map(id=>get(id).closest('.line'));
  fold('Transformatie',true,transformRows);
  fold('Materiaal',false,[get('model-preset').closest('.line'),
    labels(['model-color','model-metalness','model-roughness','model-opacity'])]);
  fold('Vorm en herhaling',false,[labels(['model-bevel','model-array','model-axis','model-spacing','model-mirror']),
    get('model-face-tools')]);
  fold('Weergave object',false,[labels(['model-flat','model-wireframe'])]);
  objectFields.append(get('model-boolean-operation').closest('details'));
  const applyBar=element('div','line workspace-apply');
  for(const id of ['model-apply','model-focus','model-reset-transform','model-duplicate','model-delete']) applyBar.append(get(id));
  objectFields.append(applyBar);
  modelTabs.show('designer-create');

  // Context-specific panels keep their original IDs for the engine.
  work.classList.add('workspace-context');
  app.classList.add('workspace-ready');
  return {
    projectChanged(id, hasMotion) {
      setFocus(false);
      const isGame=['level','neon','garden'].includes(id);
      const hasTools=isGame || ['pose','lantern','frog','duck','physics','modeling','character','sportcar','oak','benchmark'].includes(id);
      tabs.hide('studio-work',!hasTools);
      tabs.hide('studio-motion',!hasMotion);
      tabs.show(hasTools ? 'studio-work' : 'studio-inspector');
      if (id === 'modeling') modelTabs.show('designer-create');
      work.scrollTop=0;
    },
  };
}
