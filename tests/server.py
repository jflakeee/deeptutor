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
    def test_private(self):
        from unittest.mock import patch
        from private_backup import private
        for visibility,allowed in [('private',True),('public',False),('internal',False)]:
            meta={'visibility':visibility,'private':visibility!='public','full_name':'owner/example'}
            with patch('private_backup.api',return_value=meta):
                if allowed:
                    self.assertEqual(private('owner/example'),'repos/owner/example/contents/books/')
                else:
                    with self.assertRaises(ValueError):
                        private('owner/example')
                with self.assertRaises(ValueError):
                    private('owner/other')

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
            data=b'DTBOOK1\n'+bytes(80)
            post=Request(url+'/private-backup',data=data,headers={'Content-Type':'application/octet-stream'})
            with self.assertRaises(HTTPError) as blocked:
                urlopen(post)
            self.assertEqual(blocked.exception.code,403)
            post.add_header('Origin',url)
            with patch.dict(os.environ,{'DT_BACKUP_REPO':'owner/example'}),patch('private_backup.upload',return_value='test.dtbook') as upload:
                with urlopen(post) as r:
                    self.assertEqual(json.load(r)['name'],'test.dtbook')
                upload.assert_called_once()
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
