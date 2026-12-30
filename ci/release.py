"""Only update an existing private, versioned BookHunter web app."""
import time
import json, os, re, sys, urllib.request as http
from pathlib import Path
from urllib.parse import urlencode
from urllib.error import HTTPError

def require(ok, why):
    if not ok:
        raise ValueError(why)

def sync(api, sid, did, publish):
    dep = '/deployments/' + did
    def target():
        d = api(dep)
        cfg = d['deploymentConfig']
        entries = d['entryPoints']
        require(d['deploymentId']==did and cfg['scriptId']==sid and cfg['versionNumber']>0 and len(entries)==1, 'deployment mismatch')
        app = entries[0]['webApp']
        opt = app['entryPointConfig']
        require(opt['access']=='MYSELF' and opt['executeAs']=='USER_DEPLOYING','not private owner-only')
        return cfg,app['url']
    cfg,url = target()
    old = cfg['versionNumber']
    print('Existing version',old)
    if os.getenv('GITHUB_ACTIONS') and api.__module__==__name__:
        print('Canonical URL:',url=='https://script.google.com/macros/s/'+did+'/exec')
    def files(v=None):
        raw = api('/content'+('' if v is None else '?versionNumber='+str(v)))['files']
        kinds = {'JSON':'appsscript','HTML':'Index','SERVER_JS':None}
        require(len(raw)==3 and {x['type'] for x in raw}==set(kinds),'unexpected project files')
        out = {}
        for x in raw:
            k = x['type']
            require(x['name']==kinds[k] or (k=='SERVER_JS' and x['name'] in ('Code','コード')),'unexpected file name')
            out[k] = {a:x[a] for a in ('name','type','source')}
        manifest = json.loads(out['JSON']['source'])
        web = manifest.get('webapp',{})
        require(web.get('access')=='MYSELF' and web.get('executeAs')=='USER_DEPLOYING','check private manifest')
        require('BookHunter' in out['SERVER_JS']['source'] and 'BookHunter' in out['HTML']['source'],'wrong project')
        return out
    def canonical(obj):
        return {k:(x['name'],json.loads(x['source']) if k=='JSON' else x['source'].replace('\r\n','\n').strip()) for k,x in obj.items()}
    head = files()
    require(canonical(head)==canonical(files(old)),'unpublished edits: review editor before release')
    desired = {k:dict(v) for k,v in head.items()}
    for k,name in [('HTML','Index.html'),('SERVER_JS','Code.gs')]:
        desired[k]['source'] = Path('apps-script',name).read_text(encoding='utf8')
    same = canonical(head)==canonical(desired)
    print('Private deployment verified. Changes:',not same)
    if not publish or same:
        return
    require(target()==(cfg,url) and canonical(files())==canonical(head),'concurrent edit')
    api('/content','PUT',{'files':list(desired.values())})
    require(canonical(files())==canonical(desired),'editor verification failed')
    label = 'BookHunter '+os.environ['GITHUB_SHA'][:12]
    v = api('/versions','POST',{'description':label})['versionNumber']
    require(canonical(files(v))==canonical(desired) and target()==(cfg,url),'version verification failed')
    api(dep,'PUT',{'deploymentConfig':dict(cfg,versionNumber=v,description=label)})
    for delay in (0,2,4,8,16):
        if delay: time.sleep(delay)
        current,actual = target()
        require(actual==url,'deployment URL changed')
        if current['versionNumber']==v: break
        require(current['versionNumber']==old,'unexpected concurrent deployment')
    else:
        raise ValueError('check deployed version')
    print('Verified version',v,'previous version',old)

def main():
    def get(k):
        value=os.getenv('GAS_'+k,'').strip()
        require(value,'missing GAS_'+k)
        return value
    sid,did=get('SCRIPT_ID'),get('DEPLOYMENT_ID')
    require(all(re.fullmatch('[A-Za-z0-9_-]+',i) for i in (sid,did)),'invalid ID')
    params={k.lower():get(k) for k in ('CLIENT_ID','CLIENT_SECRET','REFRESH_TOKEN')}
    params['grant_type']='refresh_token'
    print('Stage: OAuth',flush=True)
    with http.urlopen('https://oauth2.googleapis.com/token',urlencode(params).encode(),timeout=25) as r:
        token=json.load(r)['access_token']
    def api(path,method='GET',body=None):
        print('Stage: '+path.split('?')[0].split('/')[1],flush=True)
        req=http.Request('https://script.googleapis.com/v1/projects/'+sid+path,
            None if body is None else json.dumps(body).encode(),
            {'Authorization':'Bearer '+token,'Content-Type':'application/json'},method=method)
        with http.urlopen(req,timeout=30) as r:
            return json.load(r)
    sync(api,sid,did,os.getenv('MODE')=='deploy')

if __name__=='__main__':
    try: main()
    except HTTPError as e:
        reason='unknown'
        try:
            error=json.load(e)['error']
            code=error.get('status') if isinstance(error,dict) else error
            if code in ('invalid_grant','invalid_client','invalid_request','unauthorized_client','invalid_scope','INVALID_ARGUMENT','PERMISSION_DENIED','NOT_FOUND','UNAUTHENTICATED','FAILED_PRECONDITION'):
                reason=code
            if isinstance(error,dict):
                for item in error.get('details',[]):
                    if item.get('reason') in ('SERVICE_DISABLED','ACCESS_TOKEN_SCOPE_INSUFFICIENT'):
                        reason=item['reason']
        except Exception:
            pass
        sys.exit('Google HTTP '+str(e.code)+' reason='+reason)
    except ValueError as e: sys.exit(str(e) if type(e)==ValueError else 'Invalid JSON')
    except Exception as e: sys.exit('Release stopped: '+type(e).__name__)
