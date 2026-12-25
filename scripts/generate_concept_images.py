import json,glob,os,hashlib,re,html,textwrap,shutil
SRC='/home/hatch/workspace/kaizenq-pr/repo/frontend/public/courses-json'
OUT='/home/hatch/workspace/kaizenq-concept-gen/staging'
IMG=os.path.join(OUT,'frontend/public/assets/concepts')
JSONOUT=os.path.join(OUT,'frontend/public/courses-json')
os.makedirs(IMG,exist_ok=True);os.makedirs(JSONOUT,exist_ok=True)
PALETTES=[('#0f172a','#2563eb','#38bdf8'),('#111827','#7c3aed','#f472b6'),('#052e16','#16a34a','#a3e635'),('#2a1207','#ea580c','#facc15'),('#082f49','#0891b2','#67e8f9'),('#2e1065','#9333ea','#c084fc'),('#450a0a','#dc2626','#fb923c'),('#042f2e','#0d9488','#5eead4')]
MOTIFS=[
 (r'python|java|javascript|typescript|code|programming|function|variable|loop|syntax|react|angular|vue|node|html|css|web|frontend|backend|api','code'),
 (r'data|database|sql|analytics|chart|statistics|excel|table|query','data'),
 (r'\bai\b|machine learning|deep learning|neural|model|nlp|computer vision|rag|llm|prompt','ai'),
 (r'cloud|aws|azure|docker|kubernetes|devops|server|deploy|linux|git','cloud'),
 (r'security|cyber|network|encryption|firewall|hacking|password','security'),
 (r'design|ui|ux|figma|color|typography|brand|creative|video|photo','design'),
 (r'business|marketing|finance|account|management|sales|entrepreneur|product','business'),
 (r'health|medical|biology|dna|clinical|pharma|patient|bio','health'),
 (r'mobile|android|ios|app','mobile'),
 (r'engineering|mechanical|electrical|civil|autocad|circuit|robot','engineering'),
]
def motif(text):
 t=text.lower()
 for pat,m in MOTIFS:
  if re.search(pat,t): return m
 return 'concept'
def icon(m,c):
 s=f'stroke="{c}" stroke-width="14" fill="none" stroke-linecap="round" stroke-linejoin="round"'
 d={
 'code':f'<path d="M430 250 L330 340 L430 430" {s}/><path d="M650 250 L750 340 L650 430" {s}/><path d="M580 220 L500 460" {s}/>',
 'data':f'<ellipse cx="540" cy="240" rx="170" ry="55" {s}/><path d="M370 240 v200 c0 30 76 55 170 55 s170-25 170-55 V240" {s}/><path d="M370 340 c0 30 76 55 170 55 s170-25 170-55" {s}/>',
 'ai':f'<circle cx="540" cy="340" r="80" {s}/><circle cx="540" cy="340" r="18" fill="{c}"/><path d="M540 180 v80 M540 420 v80 M380 340 h80 M620 340 h80 M425 225 l55 55 M600 400 l55 55 M655 225 l-55 55 M480 400 l-55 55" {s}/>',
 'cloud':f'<path d="M390 450 h300 a95 95 0 0 0 10-190 a140 140 0 0 0-265-35 A105 105 0 0 0 390 450z" {s}/><path d="M540 520 v-120 M485 455 l55-55 55 55" {s}/>',
 'security':f'<path d="M540 170 l170 60 v130 c0 110-75 180-170 220 C445 540 370 470 370 360 V230z" {s}/><path d="M465 345 l55 55 105-115" {s}/>',
 'design':f'<circle cx="470" cy="300" r="120" {s}/><rect x="520" y="270" width="220" height="220" rx="24" {s}/><path d="M400 500 L680 220" {s}/>',
 'business':f'<path d="M350 500 V300 M500 500 V220 M650 500 V360 M800 500 V180" {s}/><path d="M320 260 L500 170 L640 300 L820 140" {s}/>',
 'health':f'<path d="M540 520 C380 400 350 300 420 235 c55-50 120-20 120 35 0-55 65-85 120-35 70 65 40 165-120 285z" {s}/><path d="M400 350 h90 l35-70 55 130 35-60 h80" {s}/>',
 'mobile':f'<rect x="440" y="150" width="200" height="390" rx="36" {s}/><path d="M510 480 h60" {s}/><circle cx="540" cy="320" r="55" {s}/>',
 'engineering':f'<circle cx="540" cy="340" r="95" {s}/><circle cx="540" cy="340" r="35" {s}/><path d="M540 170 v70 M540 440 v70 M370 340 h70 M640 340 h70 M420 220 l50 50 M610 410 l50 50 M660 220 l-50 50 M470 410 l-50 50" {s}/>',
 'concept':f'<circle cx="540" cy="340" r="150" {s}/><path d="M540 220 v240 M420 340 h240" {s}/><circle cx="540" cy="340" r="28" fill="{c}"/>',
 }
 return d[m]
def svg(course,lesson,idx):
 h=int(hashlib.sha256((course+lesson).encode()).hexdigest()[:8],16)
 bg,a,b=PALETTES[h%len(PALETTES)]; m=motif(course+' '+lesson)
 title=re.sub(r'^Module \d+\s*-\s*','',lesson).strip() or lesson
 lines=textwrap.wrap(title,26)[:3]
 tsp=''.join(f'<tspan x="80" dy="{0 if i==0 else 58}">{html.escape(x)}</tspan>' for i,x in enumerate(lines))
 circles=''.join(f'<circle cx="{(h>>(i*3))%1150+25}" cy="{(h>>(i*2+1))%620+25}" r="{18+i*13}" fill="{b}" opacity="0.10"/>' for i in range(7))
 return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675" role="img" aria-label="{html.escape(title)}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{bg}"/><stop offset="1" stop-color="{a}"/></linearGradient></defs>
<rect width="1200" height="675" fill="url(#g)"/>{circles}
<g transform="translate(90,-10) scale(0.92)">{icon(m,b)}</g>
<text x="80" y="92" font-family="Arial,Helvetica,sans-serif" font-size="25" font-weight="700" letter-spacing="4" fill="{b}">KAIZENQ CONCEPT</text>
<text y="500" font-family="Arial,Helvetica,sans-serif" font-size="50" font-weight="800" fill="#ffffff">{tsp}</text>
<text x="82" y="640" font-family="Arial,Helvetica,sans-serif" font-size="26" fill="#e2e8f0">{html.escape(course[:64])}</text>
</svg>'''
count=0
for f in sorted(glob.glob(SRC+'/*.json')):
 if f.endswith(('index.json','internships.json')): continue
 d=json.load(open(f)); slug=d.get('slug') or os.path.basename(f)[:-5]
 for mod in d.get('modules',[]):
  for les in mod.get('lessons',[]):
   name=re.sub(r'[^a-z0-9]+','-',les['id'].lower()).strip('-')+'.svg'
   alt=(les.get('conceptImage') or {}).get('alt') or les.get('moduleTitle') or les['title']; open(os.path.join(IMG,name),'w').write(svg(d['title'],alt.split('—')[0].strip(),count))
   url=f'/assets/concepts/{name}'
   les['conceptImage']={'url':url,'alt':f"{les['title']} — {d['title']}",'caption':les['title']}
   les['topicImageUrl']=url
   # replace embedded unsplash image in content with generated concept image
   for k in ('content','readingContent'):
    if isinstance(les.get(k),str):
     les[k]=re.sub(r'!\[[^\]]*\]\(https://images\.unsplash\.com/[^)]+\)',f"![{les['title']}]({url})",les[k],count=1)
   count+=1
 json.dump(d,open(os.path.join(JSONOUT,os.path.basename(f)),'w'),ensure_ascii=False,separators=(',',':'))
print('lessons',count,'svgs',len(os.listdir(IMG)))
