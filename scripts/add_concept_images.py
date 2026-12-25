#!/usr/bin/env python3
"""Add a topic-relevant concept image to every KaizenQ lesson.

- Lessons that already have a markdown image keep it.
- Lessons without one get `![<module concept>](<unsplash url>)` inserted
  right after the first heading of their markdown content.
- Every lesson/unit/module/topic also gets `topicImageUrl` (hero banner
  rendered by LessonContentPanel) and lessons get a structured
  `conceptImage: {url, alt, caption}` field.
- Images come from the already-verified Unsplash thumbnails in the course
  catalog, chosen by keyword match on the module/lesson title, then by
  course category rotation, then the course thumbnail. No new unverified
  photo IDs are introduced.
Idempotent: re-running does not duplicate images.
"""
import json, re, glob, os, collections

ROOT = os.path.join(os.path.dirname(__file__), '..', 'frontend', 'public', 'courses-json')
PARAMS = '?auto=format&fit=crop&w=1200&fm=webp&q=85'

# keyword -> course slug whose catalog thumbnail illustrates that concept
KEYWORD_SLUG = [
    (r'\breact\b|jsx|component|hooks?|virtual dom', 'react-js-complete-course'),
    (r'next\.?js|server.side render|ssr', 'nextjs'),
    (r'typescript|type system|interfaces?', 'typescript'),
    (r'javascript|\bdom\b|es6|async|promise', 'javascript'),
    (r'node|express|rest api|backend|server', 'nodejs'),
    (r'html|css|web development|frontend|responsive', 'web-development'),
    (r'\bpython\b|pandas|numpy', 'python-through-oops'),
    (r'\bjava\b|spring|oops|object.oriented', 'java-through-oops'),
    (r'\bc programming\b|pointers?|memory management', 'c-programming'),
    (r'data structure|algorithm|sorting|searching|tree|graph|linked list|stack|queue', 'data-structures-and-algorithms'),
    (r'database|sql|mysql|postgres|mongodb|normali[sz]ation|transaction', 'database-management-system'),
    (r'git|github|version control|branch|merge', 'git-github-mastery'),
    (r'linux|terminal|shell|bash|command line', 'linux-systems-administration-mastery'),
    (r'docker|container', 'docker'),
    (r'kubernetes|k8s|pod|cluster|helm', 'kubernetes-complete-course-beginner-to-advanced'),
    (r'\baws\b|amazon|ec2|s3|lambda|cloud concept', 'aws'),
    (r'azure|microsoft cloud', 'microsoft-azure-cloud-architect'),
    (r'devops|ci/cd|pipeline|jenkins|deployment', 'devops-engineering'),
    (r'machine learning|\bml\b|regression|classification|model training', 'machine-learning'),
    (r'generative ai|genai|llm|prompt|agent|chatgpt|rag\b', 'generative-ai-agentic-ai'),
    (r'artificial intelligence|\bai\b|neural|deep learning', 'artificial-intelligence'),
    (r'data science|data analytics|visualization|dashboard|statistics', 'data-science'),
    (r'power bi|excel|spreadsheet', 'power-bi-data-analytics'),
    (r'cyber|security|encryption|firewall|threat|hacking', 'cyber-security'),
    (r'network|ccna|routing|switching|tcp|ip address', 'ccna-200-301-networking'),
    (r'android|mobile app|kotlin', 'android-app-development'),
    (r'blockchain|web3|smart contract|crypto', 'blockchain-development'),
    (r'\biot\b|internet of things|sensor', 'internet-of-things-iot'),
    (r'robot|automation', 'robotics'),
    (r'drone|aerodynamic|propulsion', 'drone-engineering-technology'),
    (r'electric vehicle|\bev\b|battery|hybrid', 'hybrid-electric-vehicles'),
    (r'embedded|microcontroller|arduino|circuit', 'embedded-systems'),
    (r'vlsi|chip|semiconductor|verilog', 'vlsi-design'),
    (r'quantum', 'quantum-computing'),
    (r'ar/vr|virtual reality|augmented|metaverse', 'ar-vr-development'),
    (r'ui/ux|user experience|user interface|wireframe|figma|prototype', 'ui-ux-design'),
    (r'graphic design|typography|color theory|branding', 'graphic-design'),
    (r'autocad|cad\b|drawing|revit|construction|structural', 'autocad'),
    (r'car design|automotive|engine', 'car-design'),
    (r'product management|roadmap|stakeholder', 'product-management'),
    (r'marketing|seo|social media|advertis', 'digital-marketing'),
    (r'finance|accounting|investment|banking|stock|trading|budget', 'finance-fundamentals'),
    (r'human resource|\bhr\b|recruitment|employee', 'human-resource-management'),
    (r'supply chain|logistics|inventory|warehouse', 'supply-chain-management'),
    (r'entrepreneur|startup|business plan', 'entrepreneurship'),
    (r'bioinformatics|genetic|dna|genome', 'genetic-engineering'),
    (r'microbiology|bacteria|virus|culture', 'microbiology'),
    (r'molecular|protein|cell biology', 'molecular-biology'),
    (r'nutrition|diet|health management', 'nutrition-health-management'),
    (r'clinical|pharma|medical|patient|healthcare', 'clinical-sas'),
    (r'salesforce|crm|customer relationship', 'salesforce-administration-crm'),
    (r'sap|erp', 'sap-fico-finance-controlling'),
    (r'servicenow|it service', 'servicenow-csa-administration'),
    (r'selenium|testing|test automation|qa\b', 'selenium-testing-java'),
    (r'matlab|simulation|numerical', 'matlab-engineering-computing'),
    (r'food|sensory|taste', 'food-technology'),
    (r'petroleum|oil|gas|drilling', 'petroleum-engineering'),
    (r'nano', 'nano-technology'),
    (r'psychology|mental health|behaviour|behavior|cognition', 'psychology-fundamentals'),
    (r'interview|career|placement|resume|communication', 'career-placement-interview-mastery'),
    (r'law|legal|contract|corporate governance', 'acca-f4-corporate-business-law'),
    (r'project|portfolio|capstone', 'career-placement-interview-mastery'),
]

def clean_title(t):
    t = re.sub(r'^Module\s*\d+\s*[:\-–]\s*', '', t or '').strip()
    t = re.sub(r'\s*[—\-–]\s*(Practice|Complete Notes).*$', '', t).strip()
    return t or 'Course concept'

def main():
    index = json.load(open(os.path.join(ROOT, 'index.json')))
    thumb = {c['slug']: c['thumbnail'].split('?')[0] for c in index}
    cat_pool = collections.defaultdict(list)
    for c in index:
        u = c['thumbnail'].split('?')[0]
        if u not in cat_pool[c['category']]:
            cat_pool[c['category']].append(u)
    all_pool = sorted({u for v in cat_pool.values() for u in v})

    def pick(text, course, module_idx, exclude=None):
        low = text.lower()
        for pat, slug in KEYWORD_SLUG:
            if re.search(pat, low) and slug in thumb and thumb[slug] != exclude:
                return thumb[slug]
        pool = cat_pool.get(course.get('category'), []) or all_pool
        for k in range(len(pool)):
            u = pool[(module_idx + k) % len(pool)]
            if u != exclude:
                return u
        return thumb.get(course.get('slug'), all_pool[0])

    stats = collections.Counter()
    for path in sorted(glob.glob(os.path.join(ROOT, '*.json'))):
        if path.endswith(('index.json', 'internships.json')):
            continue
        course = json.load(open(path))
        for mi, mod in enumerate(course.get('modules', [])):
            mod_title = clean_title(mod.get('title'))
            units = []
            for top in mod.get('topics', []):
                if isinstance(top, dict):
                    units.extend(top.get('learningUnits', []) or [])
            lessons = mod.get('lessons', []) or []
            # process lessons and their learningUnit copies identically
            for lesson in lessons + units:
                if not isinstance(lesson, dict):
                    continue
                text = f"{mod.get('title','')} {lesson.get('title','')}"
                existing = None
                for field in ('readingContent', 'content', 'conceptTheory', 'notes'):
                    v = lesson.get(field)
                    if isinstance(v, str):
                        m = re.search(r'!\[[^\]]*\]\((https://images\.unsplash\.com/[^)?]+)', v)
                        if m:
                            existing = m.group(1); break
                concept_url = existing or pick(text, course, mi)
                caption = f"{mod_title} — {course.get('title','KaizenQ')}"
                if not existing:
                    for field in ('readingContent', 'content', 'conceptTheory', 'notes'):
                        v = lesson.get(field)
                        if isinstance(v, str) and v.strip() and '![' not in v:
                            img = f"![{caption}]({concept_url}{PARAMS})"
                            # insert after first markdown heading, else at top
                            m = re.match(r'(\s*#[^\n]*\n)', v)
                            lesson[field] = (v[:m.end()] + '\n' + img + '\n' + v[m.end():]) if m else (img + '\n\n' + v)
                            stats['inserted_fields'] += 1
                    stats['lessons_imaged'] += 1
                else:
                    stats['lessons_already'] += 1
                lesson['conceptImage'] = {'url': concept_url + PARAMS, 'alt': caption, 'caption': caption}
                hero = pick(text, course, mi + 1, exclude=concept_url)
                lesson['topicImageUrl'] = hero + PARAMS
            hero = pick(mod.get('title', ''), course, mi + 1)
            mod['topicImageUrl'] = hero + PARAMS
            for top in mod.get('topics', []):
                if isinstance(top, dict):
                    top['topicImageUrl'] = hero + PARAMS
            stats['modules'] += 1
        stats['courses'] += 1
        with open(path, 'w') as f:
            json.dump(course, f, ensure_ascii=False)
    print(dict(stats))

if __name__ == '__main__':
    main()
