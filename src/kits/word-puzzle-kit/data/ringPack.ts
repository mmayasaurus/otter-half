// Written by scripts/build-rings.mjs from word-kit's lists. Do not edit by hand.

/** The count limits every ring below was chosen with. */
export const RING_PACK_LIMITS: Readonly<{ required: readonly [number, number]; bonusMax: number }> = {
  required: [16, 45], bonusMax: 220,
};

/** Answers a reviewer did not want as the only full bloom of a ring (data/ring-veto.txt). */
export const RING_VETO: readonly string[] = 'chapbook decrepit flighty gunfire paranoid withhold'.split(' ');

/** Reviewed rings, heart first, petals a to z. Daily rings are picked by index: the order must not change. */
export const RING_PACK: readonly string[] = `
telnovy caimnru rceikty gaciknp degilnu nadehlr beglmru lefmory reilqtu nacdehi echimny rabintv yeilnrt
ecmoptu nacdilr mcenory nbceimo lacfjkp reimtux ainoptu dhilnow efhlopu taimruy iahlrty lcemopx iabdgnw
tdimnop ueilmpt neghlty pdnoruw heilnpw ibehlmt dbehmoy tainquy nabdgiw ucijnot kacdlop caegilr ngilqtu
yacfltu vaeijln gaciknr macehly gabdinw feginru ncelopu racdimt maeglpu gaceino oabceir vaeginw neghilp
bclmruy adfhlnu iabenor iadhrtw nachity nabejow definty mcdeilo tamorwy thlmnoy naghotu veinort gaelotv
felorvw lafimpy taghorw cailrty oaghntu wehkmor vaegint rfimnou ufimnor rcdefkl ydeoprw uadinot labdirz
oabcekn cefiklr aegluvy madklnr yaghmno yabcklp vcenort caginrv icehmny uadfhln yaeimnt yaelmpt ucenorv
uaelopt naeghox vcenoru oeilntu dahirtw feginor abclnoy damnort adflmnr bacgklo nadlruy adhiloy vacegor
failmpy ibdglnu oabcekm celmopx ucenoqr pacefty bainrtv ocenruv facilry fdnoruy gabdluy bahilno cagiknr
pcdeirt cabdefk mceirtu gefinrz iceprtu lacekmr rabinow nacdimy ebcimno pcdeiru iacprvy gabilnz lahirty
ghilnrw radhitw dahnrty uadefrt lghinty cabdekn gadhiln iaghlnu cdefklr ecinotu gefinru kefiorw geinrtu
fdgilno bainorw uainqty meflory yaegluv eabckmo uacdein yaegorv tdghimn yacehlm iabglnz eailnpx efikorw
fdnopru yabekor regimnu tdghoru felmory ofimnru rcdoptu ibcgnou tbilnoy rafgimn kabcotu caegiln ragitvy
bahiltu gdehilt ubdflot fenqrtu uabdort cijnotu uceinot paceflu raimnpz uaeinqt oabeknt adhirtw eajlnop
daortuw cadilnr vacilnr idghmnt vaeiprt cemprtu racfily radklmn bdenoru labginz caghipr gcenruy udfnory
iadnotu rdginop eacfpty vacehir tacdejn oabekry hdgortu racdiln nacdgir pceirtu ncegruy igknorw eiklnuy
daimpry mcfinor aeinqtu ybilnot cefhikr idelqtu dbeinot gnopruw cadejnt yfhlotu oefgiln hadeiln ahilrty
railtuv iaelnpx ucefhlr cenrtuy nacghio eilopty gefilno dbflotu yacfilr iadnory pablory dgmopru hagortw
facelpu gadnruv leghinp nadfhlu oailrtu uadeflt rabcdkw tadnqru badhkno edhnowy haceirv nabhilo uabhilt
mbdehoy ladginp celmopt tgilnqu haeilnr ndfgilo ldefirw radhnty dagilnp veflorw tlopruy ucdelno reflmoy
gehilnp eaghnox gefhirt eghiknr labckpy hegiknr peghiln racghip ladhioy cailpty radinoy badeilu cafilty
iafnotu iefkorw efirtux rachmno ubdeilr iachnty aceflpu uaceqrt labdguy gacinor iabdlot gehilrt lbcmruy
iemrtux kabclpy iabcoru vcehoru dabilot ndforuy thilmuy ubcenor cafilry laghinu lehimor oefhlpu yabclno
hegloty fbdeinr ocelmpx iadeltu dcefino tbilmoy ndehowy adlnruy vacilno backotu cbeimno venortu cehimny
icemnru udnoprw iabceor iabcent dabilrz leghirt leforvw vailnop rbelmuy aclnptu dabhkno dabginw limortu
teimrux ideghlt cabklpy oabdilt odehnwy yaehlrt yacdeil rbclmuy najloru rdnopuw yeflmor ubdenor uabckot
rablopy tcdeirv iglnqtu belmpru ndghimt caginor ladfhnu aceghnx fabeort mehilor eabcior heflopu yaehltw
wadehrt fegilno bacdekn ianqtuy kacelmr ndgiopr odekrwy cadehin macnopy yaeginr iabdelu faemnry faegilo
ladhinr wgiknor ucegnry ndopruw ndegilu wdhilno ucejnrt yeghlot nceoruv kcefhir gacinrv ginortu ycemnor
echoruv cefhlru tabhilu vaeglot eainqtu rloptuy udghort iabdlrz pdeorwy abdginw paeilnx uefhlop acghipr
obdehmy rehkmow uaeglvy ngopruw tafinou ainqtuy icekrty ydekorw laehnvy tilmpuy cabdkry ohlmnty iaclnrv
abekory gdeilnt tefgimn gdeilnu dcefklr uacelnr gacdinr tabdhir bacdkry radginw abenqtu nabirtv nadefhr
vaegluy oahmnry ugilnqt dgikmno fcdeklr wdekory nefgirz facepty caeqrtu gdfilno rcemnoy rajlnou uaceflp
ubdelor rbcehou nbdgilu cemoptu fbdlotu oelntvy ibcglmn nadgilp iaenqtu eghilnp nefgiru ubdgiln aeijlnv
nadgiru iabnrtv iacnrtu uaghiln cbdekor lagintv oabeinr ocelnpu nahmort weiklnt yadhnrt oadrtuw ndhilow
denprtu udegiln mbcelru kcehptu yacehrt nbikmpu abejnow ehilmor tadhnry tdeghil oadhily dailnot ghilnty
hegilrt mehkorw kceirty vadeilm oefikrw tghipru uginort tadinou ncejrtu nfimoru camnopy obilnty icegntx
mfinoru daghiln uadortw odfnruy nehilpw mcelopx ecgnruy oeflmry iacgknp hdenowy iefgorv ognpruw abcdkrw
cdoprtu kbcdeor oaehnpr vaeirty efgilno haelnvy caefpty lbinoty iacgknr lenotvy ieghtwy hadeorv fagimnr
rcenoqu reflovw waghort ydehnow aehlnvy ncehimy hadefor badgluy racimnu nbefior kabcemo tfhlouy habmort
badekry badilot einoqtu kdeorwy vefgior leghoty waeginv teghloy nahmory iacenrv naeilpx nadmort ucdeipr
uegimnr iabnorw fimnoru eaginvw idhlnow ceimnru ianoptu ighnrtv eclmopx yelnotv nadgloy hadglno eabckno
faelpry baeknot baenqtu acghino wefikor ufhloty uadeilt edilqtu teghlny naiqtuy lbegmru uadlnry lbehimt
loprtuy caforty hacgipr cainotv mabcehr iejnpru feikorw yeilopt nghilty lfhotuy cenoqru hadefnr iaejlnv
rdfnouy yadhilo lacditw nabgilz yaciprv radotuw mabceko tdeilqu wadelnt ubelmry ybelmru uajlnor wamorty
leiqrtu nacilrv oeflrvw acjkopt vadelnr taclnpu rcegnuy refnqtu faeglop mcehiny elnotvy badilrz cadklop
nacilov naehlpt efginrz rabdilz bdflotu megorty nghilow tcehkpu iadhlnr racdgin deilqtu uacegor ladnruy
caeilmx radlnuy gehiknr rcenouv oabcktu vadeltu lbcemru iacgnrv uceiprt ladgnoy udeilqt ecimnru udfnopr
lginqtu facenru bcenoru ciklquy hacelmy pehilnw tailruv fdeinty taghnou ibdelru gafimnr maefnry abeinor
ydeilrv acmnopy eacghnx paefglo tcfinou ahmnory eghlnty iglorty ailortu maenptv hadirtw yaefmnr ucdeiln
ndeiopw ecfhlru rgiloty ieglrty eaijlnv eahlnvy kabcert uilmpty naimprz feilopr ajlnoru ncertuy nbeiorw
hagnotu fdeiorw nceoqru yaegnor maenpty ideforw adhilnr oainptu cainrtu uefginr gadilnp icjnotu pacinot
laehinr eacflpu iaeghnr rbcenou naehlvy fcehikr ucelrty paemntv idgkmno fenortu rginotu hadiloy abcgklo
feginrz laejnop oeinqtu vaceinr nefqrtu teilqru fdempru hadelnr ldfgino lacehmy aciprvy labcgko rcehouv
dehnowy rgnopuw ybdehmo oeghlty iadhloy dceilnu ceinotu lacnptu dnopruw radhiln ldeiqtu dekorwy nelotvy
pdenrtu obeinrw fegiorv beinrtu reghikn tadoruw mbelpru nacdeiu velnoty ldeghit iacgnor uceimnr nadiopr
nadortu yegmort acegorv uabdeil vaceirt tceginx gaefilr yceilrt nafiotu laeinpx nacgirv lacinrv uceimrt
pabehlt laeguvy fceiklr taemnpv wcdehor hamnort acegoru ceilrty abinorw ecikrty eabinor iehlnpw neghikr
ncegitx pdefmru iacflry acfjklp lacirty lcdefkr iacehrv pcemrtu odnpruw rdfnopu radnqtu naelmru palmory
pcemotu uadegnr rceimnu lakmnow eijnpru yacilpt nailopv odefirw adinory bdefinr plortuy aeoqrtu hdegilt
hcefikr cehkptu ecnoqru abcioru uadegrt iabdhrt mahnory naegivw fdeilrw dacimny yachint uaemprt yachirt
uefnqrt tachiru lacdinr aeginvw cabehmr vaehlny paginrt rdghotu rabdhit acdklop pcdehir iaclpty hacdein
eacilmx aegorvy rbcelmu fbeinor aghnotu ucelnop oabdhkn tahilry nabeqtu oaimntu abgilnz tefirux cadginr
lcdeinu ceoqrtu abcklpy tabenqu lacfiry hcdeipr cadimny tadeluv vcdeirt limptuy tacilpy ogilrty ceikrty
cbenoru nadhrty abdhirt adortuw ncdeilu cabeint racilnv oadehrv bdeinot nadhilr eafglop gadinrw oacfrty
eclnopu fcehlru ragilno adinopr vadenrt nadiory nadiotu aefgilo ebcnoru lgiorty yacilrt cahinty paemnty
yaeilrt celrtuy gaefilo machnor dainotu acginrv abejmor gadinru dainory ecdfklr ceiprtu iafhltu ngikorw
vaegory aghortw wdeopry caegoru ehilnpw ldenrtu ueinoqt uloprty labimox tginoru yadglno dfnopru caegorv
icdepru abdgluy uacinrt hailrty abceior hacirtu legirty eghloty dfgilno labhino adhnrty pcehktu iaefglo
wehilnp yalmnor lairtuv meirtux refikow teghiwy lajnoru haenopr gaeluvy ighlnty ocemptu oacmnpy ignortu
hacirty baceknr vailrtu ecmnory dcoprtu painotu ablopry racilty uadegpr dehnrtu adgnruv tabinrv nceiklr
uabenqt celnopu nacirtu dacginr befinor rachity yloprtu nacmopy ucenrty tghilny nadghlo iaertvy ucfinot
refginz oacjkpt naghilu nadghil uaceprt dacilnr yabdglu vaceort icemrtu aghmnoy ienoqtu yahilrt wadginr
vagilnt gaelnpt racginv pacdklo waehlty iachrtu mbelrtu iacdehn deghilt cabeior lamnory nbdefir iefrtux
achirtu daginrw nadehiw echkptu weknort fegimnt fadertu daginrt aehnopr uacinot cdeirtv cabioru ncijotu
daginru yafilmp kabeory eafgitu abhilno ailrtuv eghitwy ocijntu iachrty aejlnop uadeltv naemptv dghortu
raimtuy ladghin badhirt yaemnpt uadginr iadeghn rahmnoy haeginr maklnow radimpy ladghno nabiorw iadglnp
haegint nbceoru icenotu ieghknr oafintu uaghnot yamortw ifmnoru iacdenu iacdely pcelmox danortu rachitu
gahnotu bacekmo bacekno iacoprt ncdelou cailnov naempty uadnort naejlop nbiloty rcejntu abdilot bahmort
rcefhik vadehor ndimopt lcefhru wbeinor tegimnp yablopr pcelmot ebinorw ialortu ubcehor mahnort yadeimt
yadimpr ecgintx nacdejt cablnoy icefhkr tgilory pacilty ielqrtu cailnrv ydefint mbelruy tcijnou cenoruv
beinorw ndfopru bcelmru aghilnu kenortw adinotu mceprtu gadepru rahilty cdeilnu mceoptu feirtux kehinrt
ibenorw caehlmy yacfort uailort beilntu yegilrt ueijnpr iefgnrz rabciou adginru rbeglmu refitux rgiknow
pacgikn ceimrtu iacghpr racgikn ailnopv hacinty pcelnou ueilqrt idfglno ocenqru cadeily afinotu edkorwy
tacefpy facorty nbeiltu nadqrtu abinrtv wabdeor naehilr ucemprt dalnruy ucnorty feghirt madflnr lbdginu
bacioru oaefgil naclptu tcempru ueilnot pabckly yadlnru rcfimno wdehnoy iadgnrw baceior baceint pcehirt
heiknrt ybeilrt mceinru eagluvy ialrtuv nafgimy ygilort gilorty yaimrtu tcelruy iadgnru ibefnor aeilnpx
abdilrz tabdilo acefpty uafinot iabhltu ucdoprt paejlno tcdopru eafgilo nabcloy ieghlnp uaclnpt ighlnrw
ebfinor caeflpu tabckou cadeinu paclntu nalmory fadehor wadhirt ralmnoy pcdortu yahmnor mbeglru raghotw
obefinr neioqtu oadefhr uacflty iaegnvw weflorv calnptu reijnpu uacefnr rbceilm cabkotu idflmnu mcelopt
yalmopr cdehipr beilrty udgmopr adghiln iefgnru dahilnr ucdeopr nachmor fainotu leghnty racintu cabekmo
cabgklo cabekno nacimru ecfhikr tceikry dailmno nekortw teinoqu cbelmru ceiklrt lcdenou nafgimr gaeinvw
cejoprt badortu ofhltuy iaegnry odfnpru oabhiln uabdgly hdenrtu pacmnoy oaeilmr oadintu ceiklnr fadehnr
maortwy dabortu hegitwy dahiloy wdeinop ugilnpz lbdenru laeijnv gdhortu cdelnou ncemory lhimtuy hefgirt
adnqrtu oaegltv balopry odhilnw uhimprt geilrty ycelrtu habiltu rdekowy tcemopu ehkmorw naeijlv wdefilr
eabnqtu cafltuy wdefior naefmry pdfnoru iacnotu hgilnty lginpuz bilnoty dabgluy ndefity yilmptu obdeint
iadehln caeflru cemnory taeglov iacnotv dabhirt oabinrw ucemopt iacghno labcnoy uainopt eachlmy acehlmy
cahirtu nagiltv iaehlnr gbelmru uaceflr oaghrtw lcenopu abhiltu nbdelru racipvy cejnrtu padegru lacdkop
yaeirtv tadeimy bdelnru iblnoty rcefhlu gachino baclnoy laiortu neikluy gaeflop caehirv gahilnu caeklmr
bcdekor abcekmo pcejort iabhlno uaelmnr uadnqrt tefnqru ubclmry hceiprt nceimru oaklmnw abckotu oehkmrw
radgnuv iadghln pacehnt fhlotuy oadinry naehopr edghilt iadehnw lehinpw icdelnu oabciru laceimx dcehipr
yacmnop padgiln mabhort tadhirw ibdenot peijnru cdeiprt pdeinrt neijpru ubeilnt cdeipru
`.trim().split(/\s+/);
