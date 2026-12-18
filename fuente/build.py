import pathlib, re, json
R = pathlib.Path('/home/user/app'); V = pathlib.Path('/home/user/vendor')
def rd(p): return pathlib.Path(p).read_text(encoding='utf-8')
def safe(js): return js.replace('</script', '<\\/script').replace('<!--', '<\\!--')
libs = [V/'k9/package/dist/umd/klinecharts.min.js', R/'overlays.js', V/'pinets/package/dist/pinets.min.browser.js']
app = ['data.js', 'tools.js', 'pine.js', 'app1.js', 'app2.js', 'app3.js', 'app4.js']
# Indicators that ship preloaded in Mis indicadores (key, name, file)
BUILTINS = [('metodo-trader-v1', 'Método del trader (EMAs, segundo golpe, contratendencia)', 'indicadores/metodo-trader.pine')]
builtins_js = 'var PINE_BUILTINS = ' + json.dumps([{'key': k, 'name': n, 'code': rd(R/f)} for k, n, f in BUILTINS], ensure_ascii=False) + ';\n'
html = rd(R/'src/index.html')
html = html.replace('/*CSS*/', rd(R/'src/styles.css'))
html = html.replace('/*LIBS*/', '\n'.join('<script>' + safe(rd(p)) + '</script>' for p in libs))
html = html.replace('/*APP*/', '<script>\n' + safe(builtins_js + '\n'.join(rd(R/'src'/f) for f in app)) + '\n</script>')
out = R/'dist/atalaya.html'; out.parent.mkdir(exist_ok=True); out.write_text(html, encoding='utf-8')
print(out, len(html)//1024, 'KB')
