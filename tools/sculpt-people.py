import numpy as np, json
from skimage.measure import marching_cubes
import fast_simplification
# signed distance sculpting; units are metres, origin at the body centre, facing +z
L=lambda p:np.sqrt((p**2).sum(-1))
def sph(p,c,r): return L(p-np.array(c))-r
def ell(p,c,r): r=np.array(r); q=(p-np.array(c)); k0=L(q/r); k1=L(q/r**2); return k0*(k0-1)/np.maximum(k1,1e-6)
def cap(p,a,b,ra,rb=None):
    rb=ra if rb is None else rb; a=np.array(a);b=np.array(b); pa=p-a;ba=b-a; h=np.clip((pa@ba)/(ba@ba),0,1); return L(pa-h[...,None]*ba)-(ra+(rb-ra)*h)
def su(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def sm(k,*d):
    r=d[0]
    for x in d[1:]: r=su(r,x,k)
    return r
def ss(a,b,k): return -su(-a,b,k)
def torso(p):
    b=sm(.09,ell(p,(0,.3,-.01),(.215,.19,.14)),ell(p,(0,.06,.035),(.215,.215,.185)),ell(p,(0,-.13,-.015),(.205,.13,.165)))
    b=sm(.07,b,sph(p,(-.215,.4,-.01),.082),sph(p,(.215,.4,-.01),.082)); b=su(b,cap(p,(0,.4,-.02),(0,.52,-.01),.085,.08),.05)
    b=ss(b,sph(p,(0,.055,.222),.016),.02) # navel
    return sm(.04,b,ell(p,(-.09,.325,.115),(.075,.055,.035)),ell(p,(.09,.325,.115),(.075,.055,.035)))
def head(p):
    h=sm(.07,ell(p,(0,.7,-.01),(.2,.205,.2)),ell(p,(0,.58,.035),(.165,.13,.155))); h=sm(.03,h,ell(p,(0,.655,.2),(.042,.036,.05)))
    for s in(-1,1): h=su(h,ss(ell(p,(s*.205,.665,-.01),(.03,.06,.045)),ell(p,(s*.228,.668,.004),(.018,.036,.024)),.015),.02); h=sm(.05,h,ell(p,(s*.1,.61,.12),(.06,.05,.05)))
    return h
def skin(p): return su(torso(p),head(p),.045)
def suit(p):
    s=torso(p)-.017; s=sm(.05,s,cap(p,(-.11,-.16,0),(-.125,-.33,.005),.118,.125),cap(p,(.11,-.16,0),(.125,-.33,.005),.118,.125)); s=ss(s,-(-(p[...,1]+.0)) if False else (p[...,1]-.0)*-1*-1, .02) if False else np.maximum(s,p[...,1]-.005-.02*np.cos(p[...,0]*9)); s=np.maximum(s,-.325-p[...,1]); s=np.maximum(s,-np.minimum(cap(p,(-.125,-.3,.005),(-.125,-.5,.005),.095),cap(p,(.125,-.3,.005),(.125,-.5,.005),.095)))
    return su(s,cap(p,(-.2,-.012,.0),(.2,-.012,.0),.001)+9,.01)
def arm(p):
    a=sm(.04,cap(p,(0,0,0),(0,-.26,0),.068,.05),cap(p,(0,-.26,0),(0,-.47,.02),.052,.038)); a=sm(.03,a,ell(p,(0,-.545,.025),(.045,.055,.03)))
    for i,x in enumerate((-.03,-.01,.011,.031)): a=su(a,cap(p,(x,-.575,.028),(x*1.25,-.64+abs(i-1.4)*.008,.04),.0135,.0115),.012)
    return su(a,cap(p,(.035,-.53,.035),(.07,-.575,.06),.016,.013),.018)
def leg(p):
    a=sm(.06,cap(p,(0,0,0),(0,-.33,.01),.1,.066),cap(p,(0,-.33,.01),(0,-.65,-.015),.064,.045),ell(p,(0,-.44,-.025),(.055,.11,.06))); a=sm(.04,a,ell(p,(0,-.7,.05),(.055,.035,.115)))
    a=np.maximum(a,-.735-p[...,1])
    for i,x in enumerate((-.035,-.012,.008,.026,.042)): a=su(a,sph(p,(x,-.712,.158-i*.009),.019-i*.0015),.012)
    return a
def fbm(p): return np.sin(p[...,0]*41+np.sin(p[...,1]*23)*2)*np.sin(p[...,2]*37+p[...,1]*11)
def cut(p): return np.maximum(np.maximum(-(p[...,1]-.70-(p[...,2]-.02)*.52),-1), -9)
def hair_short(p):
    h=head(p)-.028-.006*fbm(p); h=np.maximum(h,(.735+np.clip(p[...,2],-.2,.2)*.42)-p[...,1]-np.where(p[...,2]<-.03,.13,0)*np.clip((-.03-p[...,2])/.1,0,1)); return su(h,ell(p,(.03,.885,.1),(.12,.05,.09))-.004*fbm(p),.04)
def hair_bob(p):
    h=sm(.05,ell(p,(0,.72,-.03),(.245,.235,.235)),ell(p,(0,.55,-.07),(.25,.2,.18)))-.007*np.sin(np.arctan2(p[...,0],p[...,2])*26); return np.maximum(h,-sm(.05,ell(p,(0,.6,.22),(.165,.215,.2)),ell(p,(0,.45,.1),(.17,.12,.2))))
def hair_bun(p): return sm(.02,hair_short(p),sph(p,(0,.95,-.1),.095)-.008*np.sin(p[...,1]*90+p[...,0]*40))
def hair_afro(p):
    h=ell(p,(0,.8,-.06),(.34,.31,.31))-.016*np.sin(p[...,0]*52)*np.sin(p[...,1]*49)*np.sin(p[...,2]*55); return np.maximum(h,-sm(.06,ell(p,(0,.58,.2),(.19,.21,.24)),ell(p,(0,.4,0),(.25,.2,.2))))
def tache(p):
    t=sm(.02,cap(p,(0,.612,.205),(-.085,.59,.17),.026,.012),cap(p,(0,.612,.205),(.085,.59,.17),.026,.012))-.003*np.sin(p[...,0]*160); ring=np.maximum(head(p)-.022-.005*fbm(p),np.abs(p[...,1]-.655)-.06); return np.minimum(t,np.maximum(ring,p[...,2]-.0))
def sunhat(p):
    r=np.sqrt(p[...,0]**2+p[...,2]**2); brim=np.maximum(np.abs(p[...,1]-(.79-.35*(r-.2)**1*.35-.02*np.sin(np.arctan2(p[...,0],p[...,2])*3)))-.011,r-.41); crown=ell(p,(0,.82,-.01),(.215,.17,.215)); crown=np.maximum(crown,.78-p[...,1]); return su(brim,crown,.03)
def cap_(p):
    c=np.maximum(ell(p,(0,.74,-.01),(.222,.185,.222)),.735-p[...,1]); r=np.sqrt(p[...,0]**2+(p[...,2]-.12)**2); br=np.maximum(np.abs(p[...,1]-.755+.5*p[...,0]**2+.12*(p[...,2]-.2))-.011,np.maximum(np.sqrt((p[...,0]/.17)**2+((p[...,2]-.14)/.22)**2)*.17-.17,.1-p[...,2])); return sm(.015,c,br,sph(p,(0,.925,-.01),.017))
allbody=lambda p: np.minimum.reduce([skin(p),suit(p),arm(p-np.array((-.26,.42,0))),arm(p-np.array((.26,.42,0))),leg(p-np.array((-.11,-.12,0))),leg(p-np.array((.11,-.12,0)))])
man={};out=b''
def bake(name,f,lo,hi,step,tris,off=(0,0,0),ao=allbody):
    global out
    ax=[np.arange(a,b+step,step) for a,b in zip(lo,hi)]; P=np.stack(np.meshgrid(*ax,indexing='ij'),-1); D=f(P.reshape(-1,3)).reshape(P.shape[:3]); v,t,_,_=marching_cubes(D,0,spacing=(step,)*3); v=v+np.array(lo)
    v,t=fast_simplification.simplify(v.astype(np.float32),t.astype(np.int32),target_count=tris) if len(t)>tris else (v,t)
    e=.004; n=np.stack([f(v+np.eye(3)[i]*e)-f(v-np.eye(3)[i]*e) for i in range(3)],-1); n/=np.maximum(L(n)[...,None],1e-9)
    a=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); 
    if (a*n[t[:,0]]).sum(-1).mean()<0: t=t[:,[0,2,1]]
    w=v+np.array(off); occ=np.zeros(len(v)); 
    for k,d in enumerate((.025,.05,.09,.15,.24)): occ+=np.clip(d-ao(w+n*d),0,None)/d*(.55**k)
    A=np.clip(1-occ*.62,.22,1); lo_=v.min(0);hi_=v.max(0)
    p16=np.round((v-lo_)/(hi_-lo_)*65535).astype('<u2'); n8=np.round(n*127).astype('i1'); c8=np.round(A*255).astype('u1'); ix=t.astype('<u2')
    m=dict(n=len(v),i=ix.size,min=[round(float(x),4) for x in lo_],max=[round(float(x),4) for x in hi_])
    for k,b in(('p',p16),('nr',n8),('c',c8),('ix',ix)): m[k]=len(out); b=b.tobytes(); out+=b+b'\0'*(-len(b)%4)
    man[name]=m; print(name,len(v),len(t))
bake('skin',skin,(-.36,-.32,-.26),(.36,.96,.32),.011,1500)
bake('suit',suit,(-.32,-.36,-.26),(.32,.06,.3),.009,420)
bake('arm',arm,(-.12,-.7,-.12),(.14,.1,.14),.0055,420,(-.26,.42,0))
bake('leg',leg,(-.14,-.78,-.14),(.14,.14,.24),.008,380,(-.11,-.12,0))
for n,f in dict(short=hair_short,bob=hair_bob,bun=hair_bun,afro=hair_afro,tache=tache,sun=sunhat,cap=cap_).items(): bake(n,f,(-.44,.3,-.44),(.44,1.16,.44),.011,520 if n!='afro' else 700,ao=lambda p,f=f:np.minimum(skin(p),f(p)))
open('/home/claude/biggerisbetter/src/models/people.bin','wb').write(out); json.dump(man,open('/home/claude/biggerisbetter/src/models/people.json','w')); print(len(out))
