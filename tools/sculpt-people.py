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

# ---- creatures and a sandcastle
def crab(p):
    b=sm(.03,ell(p,(0,.13,0),(.2,.075,.145)),ell(p,(0,.15,-.03),(.15,.075,.11)))
    for i in range(9): a=-1.35+i*.3375; b=su(b,cap(p,(np.sin(a)*.17,.13,np.cos(a)*.115),(np.sin(a)*.215,.135,np.cos(a)*.155),.018,.004),.012)
    b=b-.0025*np.sin(p[...,0]*75)*np.sin(p[...,2]*68)
    for s in(-1,1):
        for i,z in enumerate((-.1,-.045,.012,.062)):
            r=.33-abs(i-1.5)*.025; k=(s*(r*.72),.2,z*1.6); b=sm(.015,b,cap(p,(s*.15,.12,z),k,.024,.017),cap(p,k,(s*r,.0,z*2.1),.017,.005))
        e=(s*.25,.15,.17); w=(s*.235,.185,.255); b=sm(.02,b,cap(p,(s*.15,.13,.08),e,.028,.03),cap(p,e,w,.03,.035)); c=sm(.02,ell(p,(s*.215,.205,.315),(.052,.045,.075)),cap(p,(s*.235,.215,.36),(s*.175,.22,.425),.03,.007)); c=su(c,cap(p,(s*.185,.19,.35),(s*.14,.195,.4),.02,.006),.01); b=su(b,c,.02)
        b=su(b,cap(p,(s*.055,.17,.11),(s*.065,.25,.135),.013,.011),.01)
    return b
def gull(p):
    b=sm(.06,ell(p,(0,.33,-.02),(.105,.105,.2)),ell(p,(0,.35,.1),(.09,.1,.1))); b=sm(.05,b,cap(p,(0,.4,.12),(0,.52,.17),.06,.05),ell(p,(0,.555,.185),(.062,.06,.075))); t=np.maximum(np.maximum(np.abs(p[...,1]-.335-.12*(-.2-p[...,2]))-.014,np.abs(p[...,0])-.05-.25*(-.15-p[...,2])),np.maximum(-.4-p[...,2],p[...,2]+.1)); return su(b,t,.03)
def gullwing(p):
    r=None
    for s in(-1,1):
        w=ell(p,(s*.105,.37,-.04),(.028,.085,.17)); w=sm(.02,w,cap(p,(s*.09,.36,-.12),(s*.03,.37,-.38),.032,.008)); w=w-.003*np.sin((p[...,1]*1.4+p[...,2]*.5)*95); r=w if r is None else np.minimum(r,w)
    return r
def box(p,c,h,r=.01): q=np.abs(p-np.array(c))-np.array(h)+r; return L(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
def cyly(p,c,r,h,tp=0):
    d=np.sqrt((p[...,0]-c[0])**2+(p[...,2]-c[2])**2)-(r-tp*(p[...,1]-c[1])/h); return np.maximum(d,np.abs(p[...,1]-c[1])-h)
def castle(p):
    crn=lambda d,x,y,top,n: np.where(p[...,1]>top,np.maximum(d,-np.cos(np.arctan2(p[...,0]-x,p[...,2]-y)*n)*.02-.0),d)
    b=box(p,(0,.17,0),(.4,.2,.4),.02); b=np.maximum(b,-box(p,(0,.42,0),(.33,.15,.33),.01)); m=np.where(p[...,1]>.31,np.sin(p[...,0]*42)*np.sin(p[...,2]*42+1.57*0)*0+np.maximum(np.sin(p[...,0]*40),0)*0,0)
    wall=np.maximum(np.abs(p[...,0]),np.abs(p[...,2])); run=np.where(np.abs(p[...,0])>np.abs(p[...,2]),p[...,2],p[...,0]); b=np.where(p[...,1]>.315,np.maximum(b,np.sin(run*48)*.018),b)
    for x in(-.38,.38):
        for z in(-.38,.38): t=cyly(p,(x,.29,z),.15,.31,.018); t=su(t,cyly(p,(x,.56,z),.155,.05),.02); t=np.maximum(t,-cyly(p,(x,.62,z),.095,.06)); a=np.arctan2(p[...,0]-x,p[...,2]-z); t=np.where(p[...,1]>.545,np.maximum(t,np.sin(a*6)*.022),t); b=su(b,t,.015)
    k=cyly(p,(0,.42,0),.2,.42,.03); k=su(k,cyly(p,(0,.8,0),.2,.05),.02); k=np.maximum(k,-cyly(p,(0,.87,0),.125,.07)); k=np.where(p[...,1]>.785,np.maximum(k,np.sin(np.arctan2(p[...,0],p[...,2])*7)*.024),k); b=su(b,k,.015)
    b=np.maximum(b,-np.minimum(cap(p,(0,.0,.3),(0,.13,.3),.075),cap(p,(0,.0,.5),(0,.13,.5),.075))); b=np.maximum(b,-np.minimum(cap(p,(0,.6,.15),(0,.68,.15),.028),cap(p,(0,.6,.24),(0,.68,.24),.028)))
    b=su(b,ell(p,(0,-.03,0),(.72,.075,.72)),.06); return np.maximum(b,-p[...,1])-.004*np.sin(p[...,0]*61+p[...,1]*30)*np.sin(p[...,2]*57+p[...,1]*44)
bake('crab',crab,(-.4,-.02,-.3),(.4,.32,.48),.0062,1300,ao=crab)
bake('gull',gull,(-.16,.18,-.45),(.16,.66,.3),.008,700,ao=lambda p:np.minimum(gull(p),gullwing(p)))
bake('gullwing',gullwing,(-.18,.22,-.45),(.18,.5,.2),.0065,420,ao=lambda p:np.minimum(gull(p),gullwing(p)))
bake('castle',castle,(-.8,-.02,-.8),(.8,.95,.8),.0135,2600,ao=castle)
open('/home/claude/biggerisbetter/src/models/people.bin','wb').write(out); json.dump(man,open('/home/claude/biggerisbetter/src/models/people.json','w')); print(len(out))
