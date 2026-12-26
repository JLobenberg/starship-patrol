"""Rebuild original Bell Line tactical silhouettes, sector render plates and instrument artwork."""
from pathlib import Path
from math import sin,cos
from random import Random
from html import escape
O=Path(__file__).resolve().parents[1]/'assets/bell-line'
def path(d,fill,stroke='none',w=1):return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" stroke-linejoin="round"/>'
def circle(x,y,r,f,stroke='none',w=1):return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" stroke="{stroke}" stroke-width="{w}"/>'
def line(x1,y1,x2,y2,col,w=1):return f'<path d="M{x1:.1f} {y1:.1f}L{x2:.1f} {y2:.1f}" stroke="{col}" stroke-width="{w}" fill="none"/>'
def defs(c):return f'''<defs><linearGradient id="plate" x2="0.75" y2="1"><stop stop-color="#ecedf0"/><stop offset=".19" stop-color="{c}"/><stop offset=".42" stop-color="#778792"/><stop offset=".68" stop-color="#293849"/><stop offset=".85" stop-color="#586574"/><stop offset="1" stop-color="#121d2d"/></linearGradient><linearGradient id="edge" x2="1" y2=".3"><stop stop-color="#182632"/><stop offset=".45" stop-color="#3b4e60"/><stop offset=".63" stop-color="#a4abb0"/><stop offset="1" stop-color="#26394a"/></linearGradient><radialGradient id="eye"><stop stop-color="#fffbe2"/><stop offset=".29" stop-color="{c}"/><stop offset="1" stop-color="#27303b"/></radialGradient></defs>'''
def render(name,c,body,parts,core,tail=None):
 g=defs(c);plate='url(#plate)';edge='url(#edge)';g+=path(body,plate,'#0a1623',2.6)
 for d in parts:g+=path(d,edge,'#263849',.9)
 x,y,r=core
 g+=circle(x,y,r+4,'#111d29','#7f8d92',1.6)+circle(x,y,r,'url(#eye)',c,1)
 # Alternating panel seams/rivets are size-scaled details, not outlines relied on to identify a hull.
 for side in [-1,1]:
  for j in range(3):
   xx=x+side*(10+j*2.5);g+=line(xx,y-3+j*5,xx+side*5,y-4+j*5,c if j==0 else '#a6a5a1',.95)
 if tail:
  for ex,ey in tail:g+=path(f'M{ex-3} {ey} Q{ex-2} {ey-12} {ex} {ey-16} Q{ex+2} {ey-11} {ex+3} {ey}Z',c)+line(ex,ey-1,ex,ey-7,'#fffae8',1.5)
 (O/(name+'.svg')).write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">'+g+'</svg>')
render('kite','#6cd8ce','M64 110L49 82 9 59 19 31 49 46 59 30 69 30 77 46 110 30 119 59 79 82Z',['M15 56L23 35 50 51 54 67Z','M113 56L105 35 78 51 74 67Z','M46 74L59 52 64 95 70 50 81 73 64 110Z'],(64,61,7),[(58,33),(70,33)])
render('needle','#f4ae6a','M61 7L70 8 77 38 87 46 92 30 100 29 97 77 76 64 70 111 63 125 57 110 51 63 32 78 28 30 37 30 41 49 52 38Z',['M34 38L42 57 54 46 50 61 34 71Z','M94 38L85 57 76 46 79 60 94 71Z','M59 25L65 15 71 31 66 97 61 108Z'],(64,51,5),[(62,19),(68,19)])
render('loom','#b79ed3','M4 48L21 24 42 35 48 56 55 38 74 38 81 56 88 35 109 24 124 49 111 58 115 88 106 101 96 67 82 69 77 99 64 110 50 98 45 69 31 66 21 101 13 86 17 60Z',['M10 48L23 30 34 39 34 59 24 72Z','M118 48L105 30 94 39 94 59 105 72Z','M49 67L62 46 77 65 70 91 57 91Z'],(64,73,10),[(24,36),(104,36)])
render('spool','#94c7e7','M28 20L47 16 52 32 75 32 81 16 101 20 105 50 99 103 83 109 72 91 57 91 45 109 29 103 23 52Z',['M29 32L43 24 51 52 46 96 33 98 28 63Z','M99 32L85 24 77 52 82 96 95 98 100 64Z','M49 41L79 41 76 51 52 52Z','M51 73L77 73 75 83 53 83Z'],(64,63,10),[(35,23),(93,23)])
render('glasswright','#ef8e79','M10 17L37 23 56 46 63 17 69 17 75 48 93 25 119 13 111 53 92 68 105 80 86 94 75 86 64 121 53 86 42 94 23 80 37 68 18 55Z',['M14 22L37 29 56 55 49 69 24 50Z','M115 21L94 30 74 55 80 70 106 51Z','M29 79L52 66 54 78 43 87Z','M100 79L76 66 74 78 86 87Z','M63 28L70 55 65 110 57 76Z'],(64,66,9),[(27,27),(101,27)])
render('anchor','#edb574','M61 8L70 10 76 33 98 32 113 52 97 65 99 88 75 100 63 120 50 100 28 88 31 64 16 52 32 32 54 32Z',['M22 51L34 39 51 42 46 56 33 59Z','M106 51L94 39 77 42 82 56 95 59Z','M33 70L48 60 59 93 41 87Z','M94 70L80 60 69 93 86 87Z'],(64,55,13))
render('listener','#e7c282','M4 22L14 19 34 42 52 48 56 30 61 6 68 6 72 33 78 48 96 42 115 17 124 19 120 56 105 74 85 81 76 106 65 124 53 106 43 82 24 74 8 56Z',['M9 27L27 49 47 56 40 68 21 60Z','M119 27L101 49 81 56 88 68 107 60Z','M55 47L62 13 67 14 74 47Z','M46 79L57 82 65 110 73 82 83 78 69 113 64 119Z'],(64,65,18),[(27,43),(101,43)])
render('freighter','#8ad2ad','M40 27L52 16 80 16 91 34 88 63 99 82 94 108 71 116 38 110 29 88 32 63Z',['M38 44L53 41 54 90 38 91Z','M60 39L73 39 76 93 60 93Z','M78 48L88 49 84 79 78 78Z'],(65,27,4))
render('capsule','#f6ba7b','M46 31L63 16 83 32 89 63 82 92 65 109 45 96 39 66Z',['M46 55L82 54 83 64 45 66Z','M47 78L81 77 79 88 48 89Z'],(64,39,7))
render('hydrophone','#8de3db','M61 15L67 15 70 44 95 36 105 45 84 62 95 85 83 99 66 80 52 105 41 95 47 68 23 54 27 40 58 48Z',['M66 53L81 46 79 58 67 67Z','M49 72L57 66 54 86 48 92Z'],(63,61,9))
palette=[('#927658','#f6bb77'),('#694e85','#c3a2ed'),('#397879','#9bddc7'),('#934e44','#ff9c7c'),('#466785','#b9ddfb'),('#665a65','#e6c07b')]
def chart(i,big):
 rng=Random(73+i);base,light=palette[i];W,H=(1000,500) if big else (1000,950)
 a=f'<defs><linearGradient id="sky" x2="1" y2=".8"><stop stop-color="#061118"/><stop offset=".61" stop-color="{base}"/><stop offset="1" stop-color="#071320"/></linearGradient><radialGradient id="dust"><stop stop-color="{light}" stop-opacity=".39"/><stop offset="1" stop-color="{base}" stop-opacity="0"/></radialGradient><radialGradient id="planet" cx=".3" cy=".25"><stop stop-color="{base}"/><stop offset=".57" stop-color="#172731"/><stop offset="1" stop-color="#0a111d"/></radialGradient></defs>'
 a+=f'<rect width="100%" height="100%" fill="url(#sky)" opacity="{1 if big else .39}"/>'
 for n in range(8):
  x=rng.randrange(1000);y=rng.randrange(H);a+=f'<ellipse cx="{x}" cy="{y}" rx="{rng.randrange(90,310)}" ry="{rng.randrange(35,130)}" fill="url(#dust)" opacity=".55"/>'
 for _ in range(105 if big else 48):
  a+=circle(rng.randrange(W),rng.randrange(H),rng.choice([.6,.9,1.3]),rng.choice(['#e6e4d3','#b9cbcd','#949daf']))
 if i in [0,2,4]:
  x,y,r=[[780,50,117],[0,0,0],[140,87,78],[0,0,0],[815,101,117]][i];a+=circle(x,y,r,'url(#planet)',base,2)
 if big:
  if i==2:
   # Dishes on isolated drifting listening platforms, angled feed horns toward the planet.
   for x,y,k in [(296,301,1.2),(690,240,.85),(818,352,.45)]:
    a+=f'<g transform="translate({x} {y}) scale({k})">'+path('M-89 -35Q-3 47 72 -68Q17 15 -31 4Z','#5e8990','#a8ded5',3)+line(-6,-8,4,-96,'#deeee5',4)+line(-60,-41,4,-96,'#7aaca7',2)+line(65,-59,4,-96,'#7aaca7',2)+path('M-15 10L20 7 25 38 60 46 59 60 -58 63 -54 47 -24 39Z','#223c4c',light,2)+circle(4,-96,5,'#fffbc7')+'</g>'
  elif i==3:
   for j in range(7):
    x=80+j*157;y=290+36*sin(j*1.45);a+=path(f'M{x-19} {y+65}l-9 -85 27 -64 12 78 34 28 -23 50Z','#25313c',base,2)
   a+='<g transform="translate(480 205) rotate(-21) scale(1.55)">'+path('M-100 -59L-61 -43 -13 -7 0 -64 12 -8 79 -57 103 -62 66 7 20 23 1 98 -19 23 -63 7Z','#677884',light,2)+circle(0,5,12,'#f0a58a')+'</g>'
  elif i==4:
   for j in range(10):
    x=60+102*j;y=220+sin(j*.5)*83
    a+=path(f'M{x-24:.0f} {y:.0f}l24 -18 29 8 -3 72 -27 14 -23 -15Z','#334457',base,2)
    for n in range(3):a+=line(x-19,y+8+n*17,x+17,y+4+n*17,light,2)
 else:
  # Far-off navigation wreckage stays sparse; gameplay actors have priority.
  for k in range(7):
   x=rng.choice([rng.randrange(90),rng.randrange(900,1000)]);y=rng.randrange(320,H);a+=path(f'M{x} {y}l11 -15 17 6 -10 21 -14 4Z','#283543',base,.9)
 return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">{a}</svg>'
for i in range(6):(O/f'field-{i}.svg').write_text(chart(i,False))
for i,n in [(2,'dead-frequency'),(3,'knife-yard'),(4,'archive')]: (O/(n+'.svg')).write_text(chart(i,True))
