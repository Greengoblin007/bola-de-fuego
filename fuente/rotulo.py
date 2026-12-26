# El rótulo del juego en los seis idiomas: letras dibujadas aquí, punto a punto (no es ninguna tipografía).
#   python3 fuente/rotulo.py web/      -> web/rotulo-es.svg (una línea) y web/rotulo-alto-es.svg (dos, para el móvil), etc.
import math, random, sys
G = {
 'B': (76, [[(0,3),(50,-2),(71,13),(68,36),(56,47),(76,60),(77,85),(57,102),(1,98),(9,50)], [(30,22),(45,20),(46,35),(30,37)], [(30,60),(49,58),(50,79),(30,79)]]),
 'L': (62, [[(-2,1),(33,-3),(28,71),(57,62),(66,101),(0,99),(7,50)]]),
 'A': (84, [[(25,-3),(58,1),(87,100),(54,98),(50,81),(33,81),(29,101),(-4,97)], [(36,60),(47,60),(42,29)]]),
 'D': (78, [[(-1,1),(46,-3),(77,21),(79,75),(50,102),(1,98),(8,50)], [(30,24),(42,23),(52,36),(51,65),(42,76),(30,76)]]),
 'E': (64, [[(-1,3),(64,-4),(57,27),(29,24),(29,38),(53,35),(49,61),(29,60),(29,76),(59,70),(68,102),(1,98),(8,50)]]),
 'F': (62, [[(-1,3),(67,-5),(58,29),(29,25),(29,42),(54,38),(49,65),(29,64),(33,102),(-2,97),(7,50)]]),
 'U': (80, [[(-3,0),(32,-3),(28,65),(35,76),(46,76),(52,65),(49,2),(84,-3),(77,77),(56,102),(22,101),(3,78)]]),
 'G': (80, [[(20,-1),(62,-3),(82,17),(76,37),(51,39),(48,26),(35,24),(28,36),(28,67),(36,77),(50,75),(50,66),(37,64),(41,45),(84,43),(79,85),(60,102),(18,99),(-1,76),(2,21)]]),
 'O': (82, [[(20,-1),(60,-3),(83,22),(79,79),(58,102),(17,99),(-2,75),(2,21)], [(33,24),(47,23),(55,35),(53,68),(46,77),(33,76),(27,66),(28,34)]]),
 'I': (32, [[(-2,1),(33,-3),(29,50),(35,101),(-1,98),(5,50)]]),
 'R': (80, [[(-1,3),(50,-3),(75,14),(74,40),(59,56),(84,98),(51,103),(34,68),(30,68),(33,102),(-1,98),(8,50)], [(30,22),(45,20),(47,39),(30,43)]]),
 'P': (74, [[(-1,3),(52,-3),(77,16),(75,47),(55,67),(30,68),(33,102),(-2,98),(8,50)], [(30,22),(46,20),(48,41),(30,45)]]),
 'C': (74, [[(20,-1),(58,-3),(78,16),(75,40),(50,42),(47,26),(35,24),(28,36),(28,66),(36,77),(48,75),(51,61),(77,63),(75,84),(56,102),(18,99),(-1,76),(2,21)]]),
 'K': (80, [[(-1,1),(32,-3),(29,34),(47,-2),(83,2),(55,46),(86,99),(51,103),(29,64),(33,101),(-1,98),(7,50)]]),
 # Donde va la bola: en lugar de una O (*), de punto de la i o dentro de la u
 '*': (82, []),
 'i': (52, [[(8,47),(44,44),(39,72),(45,101),(8,98),(14,72)]]),
 'u': (108, [[(-3,2),(28,-3),(25,54),(38,74),(69,74),(82,54),(79,1),(111,-3),(105,76),(82,102),(26,101),(3,77)]]),
}
BOLA = {'*': (41, 50, 53), 'i': (26, 19, 25), 'u': (54, 30, 32)}
R = random.Random(7)

def linea(palabras, sep):
    """[(texto, tamaño, subida)] -> [(x, letra, tamaño, y)], ancho"""
    x, o = 0, []
    for k, (t, s, up) in enumerate(palabras):
        if k: x += sep
        for ch in t:
            o.append((x, ch, s, up)); x += (G[ch][0] + 7) * s
        x -= 7 * s
    return o, x

def dibuja(filas, nombre, W, H, titulo):
    # cada fila: letras, ancho, y de arriba, alto, curva: las puntas crecen como en un cartel de aventuras
    formas, esfera, cortes = [], None, []
    for letras, ancho, y0, k, curva in filas:
        x0 = (W - ancho * k) / 2
        def w(x, y):
            u = (x / ancho) * 2 - 1; e = 1 + curva * u * u
            return x0 + x * k, y0 + (50 + (y - 50) * e + 7 * (1 - u * u)) * k
        for i, (x, ch, s, up) in enumerate(letras):
            if ch in BOLA:
                bx, by, br = BOLA[ch]; esfera = (*w(x + bx * s, up + by * s), br * s * k)
                if ch == '*': continue
            d = ''
            for c in G[ch][1]:
                p = []
                for a, b in zip(c, c[1:] + c[:1]):
                    for q in range(4):
                        f = q / 4; j = 0 if q == 0 else R.uniform(-.7, .7)
                        p.append(w(x + (a[0] + (b[0] - a[0]) * f + j) * s, up + (a[1] + (b[1] - a[1]) * f + j) * s))
                d += 'M' + 'L'.join(f'{a:.1f} {b:.1f}' for a, b in p) + 'Z'
            formas.append(d)
        cortes.append(len(formas))
    todo = ''.join(formas); cx, cy, r = esfera
    hondo = 13
    # llamas de la bola: lenguas hacia arriba, más largas en el centro
    def llama(esc, sem, n=9):
        q = random.Random(sem); s = f'M{cx - r * esc:.1f} {cy + r * .15:.1f}'
        for i in range(n):
            u0, u1 = -1 + 2 * i / n, -1 + 2 * (i + 1) / n; um = (u0 + u1) / 2
            alto = r * (.72 + .72 * (1 - um * um)) * q.uniform(.82, 1.12) * esc
            s += f'Q{cx + (u0 * .98 + .02) * r * esc:.1f} {cy - alto * .75:.1f} {cx + (um + .1) * r * esc:.1f} {cy - alto:.1f}'
            s += f'Q{cx + um * r * esc:.1f} {cy - alto * .62:.1f} {cx + u1 * r * esc:.1f} {cy - (r * .5 * (1 - u1 * u1)) * esc:.1f}'
        return s + f'A{r * esc:.1f} {r * esc:.1f} 0 0 1 {cx - r * esc:.1f} {cy + r * .15:.1f}Z'
    # la costra: manchas de magma sobre la roca, como en las bolas del juego
    q = random.Random(11); manchas = ''
    for a, d, tam in [(.3, .5, .34), (1.5, .62, .3), (2.6, .5, .36), (3.8, .66, .28), (4.9, .52, .36), (.9, .05, .3), (5.8, .86, .24), (3.2, .95, .22), (2.0, .98, .2)]:
        mx, my = cx + math.cos(a) * d * r, cy + math.sin(a) * d * r; p = []
        for n in range(9):
            b = n / 9 * math.tau; e = tam * r * q.uniform(.55, 1.15); p.append((mx + math.cos(b) * e, my + math.sin(b) * e * .8))
        m = [((u[0] + v[0]) / 2, (u[1] + v[1]) / 2) for u, v in zip(p, p[1:] + p[:1])]
        manchas += f'M{m[-1][0]:.1f} {m[-1][1]:.1f}' + ''.join(f'Q{u[0]:.1f} {u[1]:.1f} {v[0]:.1f} {v[1]:.1f}' for u, v in zip(p, m)) + 'Z'
    base = ''.join(f'<use href="#l" y="{i}"/>' for i in range(hondo, 0, -2))
    grads = letras = ''; ini = 0
    for n, (f, fin) in enumerate(zip(filas, cortes)):
        a, b = f[2] - 16 * f[3], f[2] + 122 * f[3]
        grads += f'<linearGradient id="f{n}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="{a:.0f}" y2="{b:.0f}"><stop offset=".04" stop-color="#fff6b8"/><stop offset=".34" stop-color="#ffd52e"/><stop offset=".62" stop-color="#ff8a12"/><stop offset=".96" stop-color="#e02a10"/></linearGradient>'
        letras += f'<path fill="url(#f{n})" fill-rule="evenodd" d="{"".join(formas[ini:fin])}"/>'; ini = fin
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-label="{titulo}"><defs>{grads}
<radialGradient id="b" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#d8330f"/><stop offset=".55" stop-color="#9c1a0c"/><stop offset="1" stop-color="#4d0806"/></radialGradient>
<linearGradient id="a" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e8320f"/><stop offset=".6" stop-color="#ff8a12"/><stop offset="1" stop-color="#ffd52e"/></linearGradient>
<path id="l" fill-rule="evenodd" stroke-linejoin="round" d="{todo}"/><clipPath id="c"><use href="#l" clip-rule="evenodd"/></clipPath></defs>
<g fill="#3a0705" stroke="#3a0705" stroke-width="13"><use href="#l" y="{hondo}"/><use href="#l"/></g>
<path d="{llama(1.13, 3)}" fill="#3a0705" stroke="#3a0705" stroke-width="10" stroke-linejoin="round"/><circle cx="{cx:.1f}" cy="{cy + 8:.1f}" r="{r + 5:.1f}" fill="#3a0705"/>
<g fill="#8f140a" stroke="#8f140a" stroke-width="5">{base}</g>
<use href="#l" fill="#fff3c4" stroke="#fff3c4" stroke-width="5"/>{letras}
<g clip-path="url(#c)"><use href="#l" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5" y="3"/><use href="#l" fill="none" stroke="#8f140a" stroke-opacity=".5" stroke-width="5" y="-3"/></g>
<path d="{llama(1.13, 3)}" fill="url(#a)"/><path d="{llama(.86, 8, 6)}" fill="#ffd52e"/>
<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="url(#b)"/><clipPath id="e"><circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}"/></clipPath><g clip-path="url(#e)" stroke-linejoin="round"><path d="{manchas}" fill="#ff8a12" stroke="#ff5a0a" stroke-width="5"/><path d="{manchas}" fill="#ffd94a" stroke="#ff8a12" stroke-width="7"/></g>
<ellipse cx="{cx - r * .36:.1f}" cy="{cy - r * .44:.1f}" rx="{r * .26:.1f}" ry="{r * .15:.1f}" fill="#fff" opacity=".5" transform="rotate(-38 {cx - r * .36:.1f} {cy - r * .44:.1f})"/>
</svg>'''
    open(nombre, 'w').write(svg)

NOMBRES = { # título, primera línea y segunda (en minúscula, la palabra pequeña)
 'es': ('Bola de Fuego', 'B*LA de', 'FUEGO'), 'en': ('Fireball', 'FiRE', 'BALL'), 'fr': ('Boule de Feu', 'B*ULE de', 'FEU'),
 'de': ('Feuerkugel', 'FEuER', 'KUGEL'), 'it': ('Palla di Fuoco', 'PALLA di', 'FU*CO'), 'pt': ('Bola de Fogo', 'B*LA de', 'FOGO'),
}
o = sys.argv[1]
def trozos(texto, baja):
    return [(p.upper(), .5, baja) if p.islower() else (p, 1, 0) for p in texto.split()]
for id, (titulo, uno, dos) in NOMBRES.items():
    # una línea: FIREBALL y FEUERKUGEL son una sola palabra; el alto es siempre el mismo y el ancho, el que haga falta
    l, a = linea(trozos(uno + (' ' if ' ' in uno else '') + dos, 30), 24)
    k = min(1.5, 1300 / a); W = 1370 if id == 'es' else round(a * k + 70)
    dibuja([(l, a, 127 - 50 * k, k, .24)], f'{o}/rotulo-{id}.svg', W, 262, titulo)
    l1, a1 = linea(trozos(uno, 48), 16); l2, a2 = linea(trozos(dos, 48), 0)
    k1, k2 = min(1.4 if ' ' in uno else 1.5, 666 / a1), min(1.62, 666 / a2)
    dibuja([(l1, a1, 124 - 50 * k1, k1, .12), (l2, a2, 303 - 50 * k2, k2, .16)], f'{o}/rotulo-alto-{id}.svg', 700, 430, titulo)
