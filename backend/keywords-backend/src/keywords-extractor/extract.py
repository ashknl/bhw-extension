from keybert import KeyBERT
import sys
import json


doc = json.loads(sys.stdin.read())

text = doc['title'] + doc['body']
kw_model = KeyBERT()
keywords = kw_model.extract_keywords(text,top_n=5,use_mmr=True, stop_words='english')
keywords = [item[0] for item in keywords]
print(keywords)
sys.stdout.flush()