const entries=[
[7,"Spring",2019,464,"Fantasy","Mladá pastýřka se svým psem míří do zamrzlého údolí. Aby se do hor vrátilo jaro, musí probudit dávné strážce.","WhWc3b3KhnY","spring"],
[4,"Charge",2022,263,"Sci-fi","V opuštěné továrně pátrá muž po posledním zdroji energie. V cestě mu stojí neúnavný strážce.","UXqq0ZvbOnk","charge"],
[3,"Wing It!",2023,238,"Komedie","Kocour by rád v klidu dokončil svůj plán. Jeho ptačí spolubydlící má o vesmírné výpravě jiné představy.","u9lj-c29dxI","wing-it"],
[19,"Interstellar",2014,10140,"Sci-fi","Země pomalu přestává být obyvatelná. Pilot Cooper musí rozhodnout, co je ochoten obětovat pro budoucnost svých dětí."],
[5,"Sprite Fright",2021,630,"Horor","Skupina kamarádů se v lese setká s drobnými houbovými bytostmi. Výlet brzy nabere nečekaný směr.","_cMxraX_5RE","sprite-fright"],
[6,"Coffee Run",2020,185,"Drama","Šálek kávy spustí zběsilý běh vzpomínkami na jeden vztah. Město se mění s každým krokem.","PVGeM40dABA","coffee-run"],
[16,"Sintel",2010,888,"Fantasy","Dívka na stopě ztraceného draka putuje přes hory a pouště. Jedno setkání jí připomene cenu dlouhého pátrání.","eRsGyueVLvQ","sintel"],
[2,"Singularity",2025,391,"Sci-fi","Malá bytost čelí nečekanému setkání v hlubokém vesmíru.","l5OZu-IrXpw","singularity"],
[15,"Tears of Steel",2012,734,"Sci-fi","V Amsterdamu budoucnosti se skupina vědců pokusí napravit jediný okamžik z minulosti.","R6MlUcmOul8","tears-of-steel"],
[17,"Big Buck Bunny",2008,597,"Komedie","Trpělivost obřího králíka má své meze. Lesní výtržníci je právě překročili.","aqz-KE-bpKQ","big-buck-bunny"],
[11,"Caminandes: Llamigos",2016,150,"Komedie","Lama a malý tučňák soupeří o poslední bobuli v zasněžené Patagonii.","SkVqJ1SGeL0","caminandes-3"],
[13,"Cosmos Laundromat",2015,731,"Fantasy","Na opuštěném ostrově dostane ovce Franck zvláštní nabídku. Může si vyzkoušet úplně jiný život.","Y-rmzh0PI3c","cosmos-laundromat"],
[10,"Agent 327",2017,231,"Akční","Rutinní návštěva holičství se pro tajného agenta promění v souboj na život a na smrt.","mN0zPOpADL4","agent-327"],
[9,"The Daily Dweebs",2017,60,"Komedie","Malý pes prožije během jediné minuty pořádné dobrodružství.","RJnKaAtBPhA","dailydweebs"],
[8,"Hero",2018,237,"Akční","Ručně kreslená výprava do ulic plných tajuplných strojů.","pKmSdY56VtY","hero"],
[18,"Elephants Dream",2006,658,"Sci-fi","Dva poutníci bloudí útrobami obřího stroje. Každý v něm vidí něco jiného.","TLkA0RELQ1g","elephants-dream"],
[14,"Caminandes: Gran Dillama",2013,146,"Komedie","Koro má hlad. Mezi ním a chutným soustem stojí jediná překážka.","Z4C82eyhwgU","caminandes-2"],
[12,"Glass Half",2015,193,"Komedie","Dva návštěvníci galerie se přou o hodnotu moderního umění.","lqiN98z6Dak","glass-half"]
]
export const movies=entries.map(([num,title,year,duration,genre,desc,yt,slug])=>({id:String(num),title,year,duration,genre,desc,yt,slug,poster:'/posters/'+num+(num===19?'.jpg':'.webp'),wide:'/posters/'+(num===19?'19.jpg':'w'+num+'.webp')}))
export const slotLength=duration=>duration<=300?10:30
