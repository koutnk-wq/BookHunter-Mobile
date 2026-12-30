"""Run locally only. Requires GitHub CLI authenticated as repository admin."""
import base64,hashlib,json,secrets,subprocess,sys,webbrowser,time
from pathlib import Path
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlencode,urlsplit,parse_qs
from urllib.request import urlopen
from getpass import getpass

def main():
    repo='koutnk-wq/BookHunter-Mobile'
    subprocess.run(['gh','auth','status','--hostname','github.com'],check=True,capture_output=True)
    client=json.loads(Path(input('Desktop OAuth JSON path: ').strip().strip('"')).read_text('utf8'))['installed']
    sid=getpass('Script ID: ').strip()
    did=getpass('Deployment ID (not URL): ').strip()
    if not sid or not did or '/' in sid+did: raise ValueError()
    state=secrets.token_urlsafe(32)
    verifier=secrets.token_urlsafe(48)
    challenge=base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip('=')
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def do_GET(self):
            q=parse_qs(urlsplit(self.path).query)
            if q.get('state')!=[state]:
                self.send_error(400)
                return
            self.server.result=q
            self.send_response(200)
            self.send_header('Cache-Control','no-store')
            self.end_headers()
            self.wfile.write(b'Return to the terminal.')
    with HTTPServer(('127.0.0.1',0),Handler) as server:
        url='http://127.0.0.1:%d/'%server.server_port
        scope=' '.join('https://www.googleapis.com/auth/script.'+x for x in ('projects','deployments'))
        webbrowser.open('https://accounts.google.com/o/oauth2/v2/auth?'+urlencode(dict(client_id=client['client_id'],
            response_type='code',redirect_uri=url,state=state,scope=scope,access_type='offline',prompt='consent',
            code_challenge=challenge,code_challenge_method='S256')))
        server.timeout=2
        end=time.monotonic()+240
        while not hasattr(server,'result') and time.monotonic()<end: server.handle_request()
        code=server.result['code'][0]
    data=dict(client_id=client['client_id'],client_secret=client['client_secret'],code=code,
              code_verifier=verifier,redirect_uri=url,grant_type='authorization_code')
    with urlopen('https://oauth2.googleapis.com/token',urlencode(data).encode(),timeout=30) as r:
        refresh=json.load(r)['refresh_token']
    print(repo,'/ environment: bookhunter')
    if input('Upload 5 environment secrets? Type YES: ')!='YES': return
    for k,v in dict(SCRIPT_ID=sid,DEPLOYMENT_ID=did,CLIENT_ID=client['client_id'],
                    CLIENT_SECRET=client['client_secret'],REFRESH_TOKEN=refresh).items():
        subprocess.run(['gh','secret','set','GAS_'+k,'--repo',repo,'--env','bookhunter'],input=v.encode(),check=True)
    print('Done. Run check in GitHub Actions.')
if __name__=='__main__':
    try: main()
    except Exception as e: sys.exit('Stopped: '+type(e).__name__)
