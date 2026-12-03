"""Convierte datos/talleres_limpio.csv en app/data.js (copia de respaldo).
Uso (desde la carpeta del proyecto): python3 herramientas/csv_a_data.py
"""
import csv, json, os
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
data = []
for r in csv.DictReader(open(os.path.join(RAIZ, 'datos', 'talleres_limpio.csv'), encoding='utf-8')):
    if not r['nombre'].strip(): continue
    tel = [{'n': n, 'wa': True, 'tel': '+591' + n} for n in r['whatsapp'].split()]
    for n in r['telefono'].split():
        d = n.replace('-', '')
        tel.append({'n': n, 'wa': False, 'tel': '+591' + d})
    data.append({
        'nombre': r['nombre'].strip(),
        'tipos': [t.strip() for t in r['tipo'].split(',') if t.strip()],
        'ciudad': r['ciudad'].strip(), 'zona': r['zona'].strip(),
        'dir': r['direccion'].strip(), 'enc': r['encargado'].strip(),
        'tel': tel, 'web': r['web'].strip(),
        'lat': float(r['lat']) if r['lat'] else None,
        'lng': float(r['lng']) if r['lng'] else None,
    })
open(os.path.join(RAIZ, 'app', 'data.js'), 'w', encoding='utf-8').write('const TALLERES = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n')
print(len(data), 'negocios ->', 'app/data.js')
