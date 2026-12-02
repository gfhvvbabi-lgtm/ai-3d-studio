from pathlib import Path
import shutil
root = Path(__file__).resolve().parent.parent
dest = root / 'android/app/src/main/assets'
dest.mkdir(parents=True, exist_ok=True)
for name in ['studio-v102.js','level-v101.js','robot.js','villa.js','garden-game.js']:
    shutil.copy2(root / name, dest / name)
html = (root / 'index.html').read_text(encoding='utf-8')
assert './studio-next.js' in html and 'garden-game' in html
html = html.replace('./studio-next.js', './studio-v102.js')
html = html.replace('https://cdn.jsdelivr.net/npm/three@0.180.0/', './vendor/three/')
html = html.replace('<strong>AI 3D Studio</strong>', '<strong>Garden Quest</strong>').replace('2.0 · Core Preview', 'Android · 1.0.2').replace('Studio 2.0 Preview', 'Garden Quest 1.0.2')
html = html.replace('</style>', '''
body > .toolbar, body > .metrics, #view + .toolbar, #inspect, #inspect + details, #level-editor, #benchmark {display:none!important}
#garden-game summary{pointer-events:none}
#garden-game .line{margin:0}
.panels{max-height:46dvh!important}
#garden-hud{font-size:15px}
#garden-game{padding:9px 12px}
#garden-pad button{min-width:48px;min-height:44px}
#garden-hint{min-height:30px}
#garden-action,#garden-start{min-height:44px}
@media (orientation:landscape) and (max-height:500px){body{display:grid;grid-template-columns:1fr minmax(200px,32vw);grid-template-rows:auto 1fr auto}header{grid-column:1/-1}#view{grid-column:1;grid-row:2;min-height:0} .panels{grid-column:2;grid-row:2;max-height:none!important} footer{grid-column:1/-1} #garden-controls:not([hidden]){flex-direction:column} }
</style>''')
(dest / 'index.html').write_text(html, encoding='utf-8')
vendor = dest / 'vendor/three'
vendor.mkdir(parents=True, exist_ok=True)
src = root / 'node_modules/three'
shutil.copytree(src / 'build', vendor / 'build', dirs_exist_ok=True)
shutil.copytree(src / 'examples/jsm', vendor / 'examples/jsm', dirs_exist_ok=True)
shutil.copy2(src / 'LICENSE', vendor / 'LICENSE')
