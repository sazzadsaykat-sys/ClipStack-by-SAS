import json, os
from PIL import Image, ImageDraw, ImageFilter

import pathlib
ROOT = str(pathlib.Path(__file__).resolve().parent.parent)

# ---------- App icon (1024) ----------
S = 4096  # supersample canvas
def lerp(a, b, t): return tuple(int(a[i] + (b[i]-a[i])*t) for i in range(3))
canvas = Image.new('RGBA', (S, S), (0,0,0,0))
margin = int(S*0.098); body = S - 2*margin
bg = Image.new('RGBA', (body, body))
px = bg.load()
c1, c2 = (88, 86, 214), (10, 132, 255)   # indigo -> blue
for y in range(body):
    for x in range(0, body, 1):
        t = (x*0.35 + y*0.65)/body
        px[x,y] = lerp(c1, c2, t) + (255,)
mask = Image.new('L', (body, body), 0)
ImageDraw.Draw(mask).rounded_rectangle([0,0,body-1,body-1], radius=int(body*0.225), fill=255)
canvas.paste(bg, (margin, margin), mask)

d = ImageDraw.Draw(canvas)
cx = S//2
# clipboard board
bw, bh = int(S*0.46), int(S*0.56)
bx0, by0 = cx - bw//2, int(S*0.265)
shadow = Image.new('RGBA', (S,S), (0,0,0,0))
ImageDraw.Draw(shadow).rounded_rectangle([bx0, by0+40, bx0+bw, by0+bh+40], radius=int(S*0.05), fill=(0,0,40,110))
shadow = shadow.filter(ImageFilter.GaussianBlur(S*0.012))
canvas = Image.alpha_composite(canvas, shadow); d = ImageDraw.Draw(canvas)
d.rounded_rectangle([bx0, by0, bx0+bw, by0+bh], radius=int(S*0.05), fill=(255,255,255,255))
# clip
cw, ch = int(S*0.22), int(S*0.11)
d.rounded_rectangle([cx-cw//2, by0-int(S*0.04), cx+cw//2, by0-int(S*0.04)+ch], radius=int(S*0.03), fill=(60,60,90,255))
d.rounded_rectangle([cx-cw//2+int(S*0.03), by0-int(S*0.015), cx+cw//2-int(S*0.03), by0-int(S*0.015)+int(S*0.05)], radius=int(S*0.015), fill=(230,232,245,255))
# text lines
lx0 = bx0 + int(S*0.055)
for i,(w,col) in enumerate([(0.34,(10,132,255)),(0.30,(190,195,215)),(0.34,(190,195,215)),(0.20,(190,195,215))]):
    y = by0 + int(S*0.115) + i*int(S*0.09)
    d.rounded_rectangle([lx0, y, lx0+int(S*w), y+int(S*0.03)], radius=int(S*0.015), fill=col+(255,))
canvas = canvas.resize((1024,1024), Image.LANCZOS)
canvas.save(f'{ROOT}/assets/icon.png')

# ---------- Tray template icon ----------
def tray(size, path):
    k = 8; T = size*k
    im = Image.new('RGBA', (T,T), (0,0,0,0)); g = ImageDraw.Draw(im)
    u = T/18.0
    g.rounded_rectangle([3.2*u, 3.4*u, 14.8*u, 16.6*u], radius=2.0*u, outline=(0,0,0,255), width=int(1.5*u))
    g.rounded_rectangle([6.2*u, 1.6*u, 11.8*u, 5.2*u], radius=1.2*u, fill=(0,0,0,255))
    for i,w in enumerate([5.6, 5.6, 3.6]):
        y = 8.2*u + i*2.4*u
        g.rounded_rectangle([5.7*u, y, 5.7*u+w*u, y+1.2*u], radius=0.6*u, fill=(0,0,0,255))
    im.resize((size,size), Image.LANCZOS).save(path)
tray(18, f'{ROOT}/assets/trayTemplate.png')
tray(36, f'{ROOT}/assets/trayTemplate@2x.png')

# ---------- DMG background ----------
W,H = 660, 400
for scale, suffix in ((1,''), (2,'@2x')):
    w,h = W*scale, H*scale
    im = Image.new('RGB', (w,h))
    p = im.load()
    for y in range(h):
        for x in range(w):
            t = (x/w*0.4 + y/h*0.6)
            p[x,y] = lerp((247,248,252),(228,232,246),t)
    g = ImageDraw.Draw(im)
    # arrow between icon slots (icons at x=180 and x=480, y=190)
    ax0, ax1, ay = 262*scale, 398*scale, 190*scale
    col = (120,126,170)
    g.line([ax0, ay, ax1-14*scale, ay], fill=col, width=5*scale)
    g.polygon([(ax1, ay), (ax1-22*scale, ay-15*scale), (ax1-22*scale, ay+15*scale)], fill=col)
    im.save(f'{ROOT}/build/background{suffix}.png')

# ---------- Renderer data (emoji, kaomoji, symbols) ----------
raw = json.load(open(f'{ROOT}/node_modules/emojibase-data/en/compact.json'))
groups = {0:'smileys',1:'people',3:'animals',4:'food',5:'travel',6:'activities',7:'objects',8:'symbols',9:'flags'}
emoji = {k: [] for k in groups.values()}
for e in sorted([e for e in raw if e.get('group') in groups], key=lambda e: e.get('order', 0)):
    emoji[groups[e['group']]].append([e['unicode'], (e['label'] + ' ' + ' '.join(e.get('tags', []))).lower()])

kaomoji = {
 'Happy':   ['(＾▽＾)','(◕‿◕)','(｡◕‿◕｡)','(≧▽≦)','(★ω★)','＼(^o^)／','(*^‿^*)','(⌒‿⌒)','٩(◕‿◕｡)۶','ヽ(´▽`)/','(๑˃ᴗ˂)ﻭ','o(≧▽≦)o'],
 'Love':    ['(♡´▽`♡)','(◍•ᴗ•◍)❤','(｡♥‿♥｡)','(๑♡⌓♡๑)','(づ｡◕‿‿◕｡)づ','(｡・//ε//・｡)','(◕‿◕)♡','♡(ӦｖӦ｡)','(*´∀`)~♥','(⁄ ⁄>⁄ ▽ ⁄<⁄ ⁄)','(´,,•ω•,,)♡','(＾３＾)♡'],
 'Sad':     ['(╥﹏╥)','(T_T)','(；へ：)','(ಥ﹏ಥ)','(┬┬﹏┬┬)','(｡•́︿•̀｡)','(つ﹏⊂)','ε(´｡•᎔•｡`)з','(個_個)','(ノ_<。)','(︶︹︶)','(T⌓T)'],
 'Angry':   ['(╬ Ò﹏Ó)','(ノಠ益ಠ)ノ彡┻━┻','(｀Д´)','ヽ(`Д´)ﾉ','(◣_◢)','(¬_¬)','(`ε´)','(҂◡_◡)','(ʘ言ʘ╬)','٩(╬ʘ益ʘ╬)۶','(＃`Д´)','(⋟﹏⋞)'],
 'Surprised':['(°o°)','(⊙_⊙)','Σ(ﾟДﾟ)','(☉_☉)','w(°ｏ°)w','(◎_◎;)','(°ロ°)','(;°○°)','ヽ(°〇°)ﾉ','(O_O)','Σ(°△°|||)','(ﾟдﾟ；)'],
 'Greeting':['(＾-＾)ノ','ヾ(＾∇＾)','(*・ω・)ﾉ','(⌒▽⌒)☆','ヾ(*ΦωΦ)ノ','ヽ(・∀・)ﾉ','(^_^)/','＼(￣▽￣)／','(｡･ω･)ﾉﾞ','(ﾉ´ヮ`)ﾉ*: ･ﾟ','(｡◕‿◕｡)ﾉ','o/'],
 'Shrug & Meh':['¯\\_(ツ)_/¯','┐(´д`)┌','┐(￣ヮ￣)┌','(¬‿¬)','(´-ω-`)','(._.)','(；一_一)','(￢_￢)','(−_−;)','ಠ_ಠ','(=_=)','( ˘▽˘)っ♨'],
 'Animals': ['ʕ•ᴥ•ʔ','(=^･ω･^=)','(◕ᴥ◕ʋ)','U・ᴥ・U','(^・ω・^ )','≧◉ᴥ◉≦','V●ᴥ●V','(｡◕‿◕｡)っ🐾','ฅ^•ﻌ•^ฅ','(´(ｴ)ˋ)','⊂(･ω･*⊂)','=＾● ⋏ ●＾='],
 'Hugs & Actions':['(づ￣ ³￣)づ','(⊃｡•́‿•̀｡)⊃','⊂(・▽・⊂)','(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧','(☞ﾟヮﾟ)☞','☜(ﾟヮﾟ☜)','(งツ)ว','ᕕ( ᐛ )ᕗ','(๑•̀ㅂ•́)و✧','٩(๏_๏)۶','m(_ _)m','orz'],
 'Table Flip':['(╯°□°）╯︵ ┻━┻','┬─┬ノ( º _ ºノ)','(ノಥ益ಥ)ノ ┻━┻','┻━┻ ︵ヽ(`Д´)ﾉ︵ ┻━┻','(╯‵□′)╯︵┻━┻','┬──┬ ¯\\_(ツ)','(ﾉ≧∇≦)ﾉ ﾐ ┸━┸','(┛◉Д◉)┛彡┻━┻'],
 'Lenny & Misc':['( ͡° ͜ʖ ͡°)','( ͡~ ͜ʖ ͡°)','(•_•) ( •_•)>⌐■-■ (⌐■_■)','(▀̿Ĺ̯▀̿ ̿)','ლ(ಠ益ಠლ)','(҂‾ ▵‾)︻デ═一','(ง •̀_•́)ง','(☞ ͡° ͜ʖ ͡°)☞','( ˙͜ʖ˙)','ʕ ͡° ʖ̯ ͡°ʔ','(⌐■_■)','(~˘▾˘)~'],
}
symbols = {
 'General':  list('©®™°•·…†‡§¶‰′″‹›«»‘’“”„‚–—¡¿‽※⁂❝❞✓✔✗✘✚✜✢✣✤✥✦✧✩✪✫✬✭✮✯✰'),
 'Currency': list('$€£¥¢₹৳₽₩₺₫₱₪₦₴₸₼₿฿₡₢₣₤₥₧₨₭₮₯₰₲₳₵₶₷'),
 'Math':     list('±×÷=≠≈≡≤≥<>∞∑∏√∛∜∫∮∂∆∇∈∉∋∩∪⊂⊃⊆⊇⊕⊗⊥∠∴∵∝∀∃∄∅¬∧∨⇒⇔≪≫½⅓⅔¼¾⅛⅜⅝⅞²³¹⁰⁴⁵⁶⁷⁸⁹ⁿ'),
 'Arrows':   list('←↑→↓↔↕↖↗↘↙↩↪↺↻⇐⇑⇒⇓⇔⇕⇦⇧⇨⇩➔➜➝➞➟➠➡➢➣➤➥➦➧➨➩➪➫➬➭➮➯➱➲⟵⟶⟷↦↤⤴⤵⏎⌅⌤'),
 'Geometric':list('■□▢▣▤▥▦▧▨▩▪▫▬▭▮▯▰▱▲△▴▵▶▷▸▹►▻▼▽▾▿◀◁◂◃◄◅◆◇◈◉◊○◌◍◎●◐◑◒◓◔◕◖◗◘◙◦◯◰◱◲◳◴◵◶◷'),
 'Stars & Marks':list('★☆✡✦✧✪✫✬✭✮✯✰❂❉❊❋✱✲✳✴✵✶✷✸✹✺✻✼✽✾✿❀❁❃❄❅❆❇❈☀☁☂☃☄☎☏☑☒☓☘☙☚☛☜☝☞☟☠☢☣☮☯☸☹☺☻☼☽☾☿♀♂♠♡♢♣♤♥♦♧'),
 'Music & Misc':list('♩♪♫♬♭♮♯⌘⌥⇧⌃⎋⌫⌦⇥⇪⏏⏩⏪⏫⏬⏭⏮⏯⏸⏹⏺✂✆✇✈✉✌✍✎✏✐✑✒✙✛✝✞✟✠✡'),
 'Greek':    list('ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθικλμνξοπρστυφχψω'),
 'Latin':    list('ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿŒœŠšŽžĀāĒēĪīŌōŪū'),
 'Superscript & Sub':list('⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓ'),
 'Box Drawing':list('─│┌┐└┘├┤┬┴┼═║╔╗╚╝╠╣╦╩╬▀▄█▌▐░▒▓'),
}
js = '// Generated data for emoji, kaomoji and symbol panels.\n'
js += 'window.CS_EMOJI = ' + json.dumps(emoji, ensure_ascii=False, separators=(',',':')) + ';\n'
js += 'window.CS_KAOMOJI = ' + json.dumps(kaomoji, ensure_ascii=False, separators=(',',':')) + ';\n'
js += 'window.CS_SYMBOLS = ' + json.dumps(symbols, ensure_ascii=False, separators=(',',':')) + ';\n'
open(f'{ROOT}/renderer/data.js','w').write(js)
print('emoji groups:', {k:len(v) for k,v in emoji.items()}, 'bytes', len(js))
