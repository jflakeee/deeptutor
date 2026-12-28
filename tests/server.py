import json, threading, unittest, sys, os
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'rag'))
import serve

class Model(BaseHTTPRequestHandler):
    def do_POST(self):
        body=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        self.send_response(200)
        self.end_headers()
        self.wfile.write(json.dumps({'choices':[{'message':{'content':body['messages'][1]['content']}}]}).encode())

class Test(unittest.TestCase):
    def test_endpoint(self):
        def start(handler):
            server=ThreadingHTTPServer(('127.0.0.1',0),handler)
            self.addCleanup(server.server_close)
            self.addCleanup(server.shutdown)
            threading.Thread(target=server.serve_forever,daemon=True).start()
            return 'http://127.0.0.1:'+str(server.server_port)
        url=start(serve.Handler)
        mock=start(Model)
        with patch.object(serve,'ORIGIN',url),patch.dict(os.environ,{'DT_MODEL':'test','DT_CHAT_URL':mock,'DT_API_KEY':''}):
            with urlopen(url) as r:
                self.assertIn(b'DeepTutor',r.read())
            req=Request(url+'/ask',data=json.dumps({'prompt':'질문 [1]'}).encode(),headers={'Content-Type':'application/json'})
            with self.assertRaises(HTTPError) as caught:
                urlopen(req)
            self.assertEqual(caught.exception.code,403)
            req.add_header('Origin',url)
            with urlopen(req) as r:
                self.assertEqual(json.load(r)['answer'],'질문 [1]')
if __name__=='__main__':unittest.main()
