"""Vista 3D del muro portante cerámico de 18."""
from motor3d import SVG3D
S=2.55; OX=218; OY=318; KX,KY=.50,.34
def pr(x,y,z): return (round(OX+S*(x+KX*y),1),round(OY-S*(z+KY*y),1))
D=90; out=[]; bx=[]
def poly(ps,f,s="#5b5148",w=.5,e=""): return f'<path d="M'+"L".join(f"{a} {b}" for a,b in ps)+f'Z" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round" {e}/>'
def line(ps,s,w,e=""): return '<path d="M'+"L".join(f"{a} {b}" for a,b in ps)+f'" fill="none" stroke="{s}" stroke-width="{w}" {e}/>'
def box(x0,x1,y0,y1,z0,z1,f,dec=None,st="#5b5148",zl=None): bx.append(dict(b=(x0,x1,y0,y1,z0,z1),f=f,d=dec,s=st,zl=z1 if zl is None else zl))
def draw(q):
  x0,x1,y0,y1,z0,z1=q["b"];f=q["f"];s=q["s"];zl=q["zl"];r=[]
  F=[pr(x0,y0,z0),pr(x1,y0,z0),pr(x1,y0,z1),pr(x0,y0,zl)]
  T=[pr(x0,y0,zl),pr(x1,y0,z1),pr(x1,y1,z1),pr(x0,y1,zl)]
  R=[pr(x1,y0,z0),pr(x1,y1,z0),pr(x1,y1,z1),pr(x1,y0,z1)]
  for P,o in((T,0),(R,.13),(F,.04)):
    r.append(poly(P,f,s))
    if o:r.append(poly(P,"#000","none",0,f'fill-opacity="{o}"'))
  if q["d"]: r+=q["d"](*q["b"])
  return r
def multi(L,f,st="none",w=0): return '<path d="'+"".join("M"+"L".join(f"{a} {b}" for a,b in p)+"Z" for p in L)+f'" fill="{f}" stroke="{st}" stroke-width="{w}"/>'
def brick(x0,x1,y0,y1,z0,z1):
  A=[x0+1.4+i*4.1 for i in range(4)]
  n=max(1,round((y1-y0)/5.5));h=(y1-y0)/n
  r=[multi([[pr(a,y0,z0),pr(a+2.9,y0,z0),pr(a+2.9,y0,z1),pr(a,y0,z1)] for a in A],"#f0cdbb","#a8623f",.4)] if any(abs(y0-v)<.01 for v in FR) else []
  r.append(multi([[pr(a,y0+k*h+.9,z1),pr(a+2.9,y0+k*h+.9,z1),pr(a+2.9,y0+(k+1)*h-.9,z1),pr(a,y0+(k+1)*h-.9,z1)] for a in A for k in range(n)],"#7d3f28"))
  r.append(multi([[pr(x1,y0,z0+k*(z1-z0)/5),pr(x1,y1,z0+k*(z1-z0)/5)] for k in range(1,5)],"none","#a8583a",.35))
  return r
FR=(0,12,24,41)
M="#c9c4b8";C="#5b6470"
def course(z0,z1,st,off):
  e=[st];y=off
  while y<D:
    if y>st+3:e.append(y)
    y+=34
  e.append(D)
  for a,b in zip(e,e[1:]):
    box(0,18,a,b-(1 if b<D else 0),z0,z1,"#d98a66",brick,"#8f4f35")
    if b<D: box(0,18,b-1,b,z0,z1,M,None,"#a39d90")
# terreno, tosca
box(-34,70,0,D,-58,-40,"url(#d3-nat)",None,"#bda87c"); box(-34,0,0,D,-40,-8,"url(#d3-nat)",None,"#bda87c"); box(18,70,0,D,-40,-33,"url(#d3-nat)",None,"#bda87c")
box(18,70,0,D,-33,-19.8,"url(#d3-tos)")
box(19.6,70,0,D,-19.8,-19,"#1d4ed8",None,"#1d4ed8")
def rb(x0,x1,y0,y1,z0,z1):
  p=[pr(2.5,0,-37.5),pr(15.5,0,-37.5),pr(15.5,0,-20.5),pr(2.5,0,-20.5)]
  r=[poly(p,"none","#333",1.4)]
  for x,z,q in[(3.6,-21.6,1.8),(14.4,-21.6,1.8),(3.6,-36.4,2.3),(7.2,-36.4,2.3),(10.8,-36.4,2.3),(14.4,-36.4,2.3)]:
    a,b=pr(x,0,z); r.append(f'<circle cx="{a}" cy="{b}" r="{q}" fill="#222"/>')
  return r
box(0,18,0,D,-40,-18,"url(#d3-ha)",rb)
# cajon
box(0,18,0,D,-18,-16,C); course(-16,3,0,17); box(0,18,0,D,3,5,C); box(0,18,0,D,5,5.8,"#111",None,"#111")
box(18,19.6,0,D,-18,5.8,C)
# muro
for i,(z,st,off) in enumerate([(5.8,0,34),(25.8,12,17),(45.8,24,34),(65.8,41,17)]):
  course(z,z+19,st,off)
  if i<3: box(0,18,[12,24,41][i],D,z+19,z+20,M,None,"#a39d90")
# exterior
box(-1.7,0,0,D,-18,76,C); box(-3.7,-1.7,0,D,1,64,"#bdb7aa"); box(-4.9,-3.7,0,D,1,52,"#eee9de")
box(-2.4,-1.7,0,D,-8,-1,"#222",None,"#222")
box(-34,-2.4,0,D,-8,-1,"url(#d3-con)",None,"#777",zl=-2.6)
# piso
box(19.6,70,0,D,-19,-7,"url(#d3-con)",None,"#777")
box(19.6,70,9,D,-7,-5,C); box(19.6,70,20,D,-5,-2.7,"#d6d0bf")
def comb(x0,x1,y0,y1,z0,z1):
  return [line([pr(x,y0,z1),pr(x,min(y1,52),z1)],"#56705f",.5) for x in range(27,70,2)]
box(26.3,70,36,D,-2.7,-1.7,"#8fae9b",comb)
def tiles(x0,x1,y0,y1,z0,z1):
  return [line([pr(x,y0,z1),pr(x,y1,z1)],"#f6e6dc",1) for x in(43,)]+[line([pr(x0,y,z1),pr(x1,y,z1)],"#f6e6dc",1) for y in(72,)]
box(26.3,70,53,D,-1.7,0,"#c4704f",tiles,"#7d3f28")
box(26.3,27.6,64,D,0,8,"#c4704f",None,"#7d3f28")
# trasdosado
G="#aab2ba"
box(20.2,24.2,20,D,-2.7,-2,G)
for y in(22,): box(20.2,24.2,y,y+3.5,-2,82,G,lambda x0,x1,y0,y1,z0,z1:[poly([pr(21,y0,z0+.5),pr(23.4,y0,z0+.5),pr(23.4,y0,z1),pr(21,y0,z1)],"#7f8890","none",0)],"#59626b")
box(19.6,24.2,31,D,-2,75,"url(#d3-lana)",None,"#b9962f")
box(24.2,24.8,45,D,-2,68,"#3b63d6",None,"#1d3fa0")
box(24.8,26.3,59,D,-1.7,60,"#f7f7f4",None,"#888")
# orden: atras/izquierda/abajo primero
n=len(bx);E=1e-6
def before(a,b):
  a=a["b"];b=b["b"]
  return a[2]>=b[3]-E or a[1]<=b[0]+E or a[5]<=b[4]+E
def scr(q):
  x0,x1,y0,y1,z0,z1=q["b"];p=[pr(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)]
  return min(a for a,_ in p),max(a for a,_ in p),min(b for _,b in p),max(b for _,b in p)
sc=[scr(q) for q in bx]
dep=[set() for _ in bx]
for i in range(n):
  for j in range(n):
    if i!=j and sc[i][0]<sc[j][1] and sc[j][0]<sc[i][1] and sc[i][2]<sc[j][3] and sc[j][2]<sc[i][3]:
      if before(bx[i],bx[j]) and not before(bx[j],bx[i]): dep[j].add(i)
done=[];left=set(range(n))
while left:
  r=[i for i in sorted(left) if not dep[i]&left]
  assert r,"ciclo"
  done+=r;left-=set(r)
for i in done: out+=draw(bx[i])
def L(side,ty,pt,*t):
  px,py=pr(*pt);x=122 if side=="l" else 527
  k=-1 if side=="r" else 1
  out.append(line([(x+k*3,ty-3.5),(x+k*9,ty-3.5),(px,py)],"#555",.8))
  out.append(f'<circle cx="{px}" cy="{py}" r="2.2" fill="#ea580c" stroke="#fff" stroke-width=".6"/>')
  for i,s in enumerate(t): out.append(f'<text class="lbl" x="{x}" y="{ty+i*12}" text-anchor="{"end" if side=="l" else "start"}">{s}</text>')
L("l",128,(-.8,0,72),"Azotado hidrófugo")
L("l",164,(-2.7,0,58),"Revoque grueso 1,5 cm")
L("l",190,(-4.3,0,46),"Revoque fino 0,5 cm")
L("l",216,(6.8,0,15),"Ladrillo portante","18×19×33")
L("l",256,(5,0,5.4),"Fieltro asfáltico")
L("l",280,(3,0,4),"Capa aisladora superior")
L("l",304,(-20,8,-2),"Vereda con pendiente")
L("l",352,(3,0,-17),"Capa aisladora inferior")
L("l",392,(4.5,0,-29),"Viga portamuro H°A°","según cálculo")
L("l",436,(-18,0,-49),"Terreno natural")
L("r",62,(24.2,23.5,78),"Montante galvanizado 34")
L("r",88,(24.2,38,66),"Lana de vidrio 50 mm")
L("r",114,(24.8,52,58),"Barrera de vapor")
L("r",140,(26.3,76,46),"Placa de yeso 12,5 mm")
L("r",166,(27.6,80,4),"Zócalo cerámico")
L("r",194,(60,84,0),"Piso cerámico")
L("r",222,(70,46,-2.2),"Pegamento cementicio")
L("r",246,(70,30,-3.8),"Carpeta 2 cm")
L("r",270,(70,20,-6),"Mortero hidrófugo 1,5 cm")
L("r",300,(70,22,-13),"Contrapiso 12 cm")
L("r",328,(70,18,-19.4),"Film polietileno 200 µm")
L("r",362,(70,16,-27),"Tosca compactada")
pats='''<pattern id="d3-nat" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#cdb98f"/><path d="M2 6l5 5M10 2l4 4M9 13l5 3" stroke="#a08a60" stroke-width="1"/></pattern><pattern id="d3-tos" width="12" height="10" patternUnits="userSpaceOnUse"><rect width="12" height="10" fill="#ecdfc6"/><path d="M1 3h4M7 8h4" stroke="#bfa97f" stroke-width="1"/></pattern><pattern id="d3-con" width="18" height="16" patternUnits="userSpaceOnUse"><rect width="18" height="16" fill="#dcdcd8"/><path d="M3 4l4-2 2 3-4 2zM11 10l4-1 1 4-4 0z" fill="#c08f78"/><circle cx="4" cy="12" r="1" fill="#888"/><circle cx="14" cy="4" r="1" fill="#888"/></pattern><pattern id="d3-ha" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#c9ccd0"/><circle cx="3" cy="4" r="1.2" fill="#969ba1"/><circle cx="10" cy="10" r="1.6" fill="#a5aab0"/></pattern><pattern id="d3-lana" width="14" height="10" patternUnits="userSpaceOnUse"><rect width="14" height="10" fill="#f8dc7c"/><path d="M0 5Q3.5 -2 7 5T14 5" fill="none" stroke="#d2ab38" stroke-width=".9"/></pattern>'''
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 480" role="img" aria-label="Vista 3D por capas de muro portante cerámico de 18 cm con viga, aislaciones y piso"><defs>{pats}</defs><style>.lbl{{font:10.5px Arial,Helvetica,sans-serif;fill:#333}}</style>'+"".join(out)+'</svg>'
SVG3D["MAM-POR18"]=svg
