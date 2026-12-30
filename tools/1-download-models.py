import json,urllib.request,os,concurrent.futures as cf
N='''lambis_shell rubber_duck_toy lifebuoy life_jacket fishermans_hat plastic_monobloc_chair_01 CoffeeCart_01 boombox garden_gnome hamburger_buns strawberry_chocolate_cake trashbag football wooden_bucket_01 vintage_suitcase metal_detector Megaphone_01 WetFloorSign_01 Television_01 sofa_02 GothicBed_01 wooden_barrels_01 plastic_crate_01 standing_chalkboard_01 ocean_buoy treasure_chest rubber_boots concrete_cat_statue wicker_basket_01 medical_box wheelchair_01 stone_fire_pit wooden_picnic_table Ukulele_01 covered_car korean_public_payphone_01 painted_wooden_bench marble_bust_01 horse_statue_01 ship_pinnace bananas croissant coast_rocks_01 coast_rocks_03 namaqualand_boulder_02 namaqualand_boulder_05 sand_rocks_small_01 grass_medium_01'''.split()
H={'User-Agent':'biggerisbetter-game'}
def get(u):
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=60).read()
        except Exception as e: err=e
    raise err
def one(n):
    d='src/'+n
    if os.path.exists(d+'/done'): return n,'have'
    os.makedirs(d,exist_ok=True); f=json.loads(get('https://api.polyhaven.com/files/'+n))['gltf']['1k']['gltf']
    open(f'{d}/m.gltf','wb').write(get(f['url'])); s=0
    for p,v in f['include'].items():
        os.makedirs(os.path.dirname(f'{d}/{p}'),exist_ok=True); b=get(v['url']); s+=len(b); open(f'{d}/{p}','wb').write(b)
    open(d+'/done','w').close(); return n,round(s/1e6,1)
with cf.ThreadPoolExecutor(10) as ex:
    for j in [ex.submit(one,n) for n in N]:
        try: print(*j.result(),end=' | ')
        except Exception as e: print('ERR',str(e)[:80])
