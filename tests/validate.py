import json, pathlib, re
root=pathlib.Path(__file__).resolve().parents[1]
raw=json.loads((root/'data'/'original-v1.5.json').read_text())
norm=json.loads((root/'data'/'normalized.json').read_text())
assert norm['counts']=={'books':56,'chapters':459,'issues':72,'opinions':184,'citations':249},norm['counts']
assert len({x['id'] for x in norm['issues']})==72
assert len({(x['issue_id'],x['madhhab']) for x in norm['opinions']})==184
assert len({(x['issue_id'],x['source_order']) for x in norm['citations']})==249
assert all(x['review_status']=='needs_review' and x['published'] is False for x in norm['issues'])
assert all(x['id'].startswith(x['chapter_id']+'-') for x in norm['issues'])
assert all(x['url'].startswith(('https://','http://')) for x in norm['citations'])
assert all(x['original_payload']['title']==x['title'] for x in norm['issues'])
all_original=[x for b in raw['books'] for ch in b['chapters'] for x in ch.get('issues',[])]
byid={x['id']:x for x in all_original}
for i in norm['issues']:
  original=byid[i['id']]
  assert i['original_payload']==original
  assert len([c for c in norm['citations'] if c['issue_id']==i['id']])==len(original.get('sources',[]))
assert len([x for x in norm['issues'] if x['kind']=='agreement'])==26
assert len([x for x in norm['issues'] if x['kind']=='dispute'])==46
print('PASS: 56 books, 459 chapters, 72 issues, 184 opinions, 249 citations; complete payloads preserved. No public publication flags.')
