"""Stage the pinned CI binaries. Never rebuild, replace an asset, or move a tag."""
import concurrent.futures, hashlib, json, os, pathlib, shutil, subprocess, tempfile, time, zipfile

path = pathlib.Path
repo = os.environ['GITHUB_REPOSITORY']
source = os.environ['RELEASE_SHA']
tag = os.environ['RELEASE_TAG']
android = repo == 'GlonetX/glonetx-android'
metadata = path('.github/distribution')
root = path(os.environ['RUNNER_TEMP']) / 'publish'
root.mkdir()
base = 'repos/' + repo

def check(ok, detail):
    if not ok:
        raise RuntimeError(detail)

def api(endpoint, method='GET', **fields):
    cmd = ['gh','api','--method',method,endpoint]
    if fields:
        cmd.extend(['--input','-'])
    return json.loads(subprocess.check_output(cmd, input=json.dumps(fields).encode() if fields else None))

def digest(p):
    with p.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()

def download(entry):
    id_, expected = entry
    archive = root.parent / (id_ + '.zip')
    for attempt in range(3):
        with archive.open('wb') as out:
            rc = subprocess.call(['gh','api','repos/GlonetX/glonetx-android/actions/artifacts/'+id_+'/zip'],stdout=out)
        if rc == 0 and digest(archive) == expected:
            break
        time.sleep(3)
    else:
        raise RuntimeError('Artifact unavailable or incorrect archive digest: ' + id_)
    with zipfile.ZipFile(archive) as bundle:
        for item in bundle.infolist():
            name = path(item.filename).name
            if item.is_dir() or name in ('changelog.md','release-notes.md'):
                continue
            check(name in wanted, name)
            with bundle.open(item) as src, (root/name).open('xb') as dst:
                shutil.copyfileobj(src,dst,1024*1024)
    print('Archive verified', id_,flush=True)

def get_release():
    return api(base + '/releases/' + str(release['id']))

def verify(draft):
    r = get_release()
    check(r['draft'] == draft and not r['prerelease'] and r['tag_name'] == tag, 'incorrect release state')
    check(r['target_commitish'] == source and r['body'].replace('\r','').strip() == body, 'incorrect commit or notes')
    assets = {a['name']:a for a in r['assets']}
    check(set(assets) == set(files), 'incomplete release')
    for name, a in assets.items():
        check(a['state']=='uploaded' and a['size']==(root/name).stat().st_size and a['digest']==hashes[name],name)
    if android:
        apk = next(n for n in assets if 'x86' in n and n.endswith('.apk'))
        check('-x86-' in apk, 'Android x86 APK ordering')
    print('Verified all',len(files),'remote asset digests. Draft:',draft,flush=True)

def check_tag(name, allow_existing):
    ref = 'refs/tags/' + name
    for r in api(base+'/git/matching-refs/tags/'+name):
        if r['ref'] == ref:
            check(allow_existing and r['object']['sha']==source,'tag already exists: '+name)
            return True
    return False

check(repo in ('GlonetX/glonetx-desktop','GlonetX/glonetx-android'),repo)
check(api(base+'/commits/'+source)['sha']==source,'unknown build source')
check_tag(tag,False)
if not android:
    check_tag('v'+tag,True)
sums = {row.split()[1]:row.split()[0] for row in (metadata/'SHA256SUMS').read_text().splitlines()}
wanted = set(sums) | {n+'.sha256' for n in sums}
check(len(sums) == (5 if android else 14), 'incorrect file count')
archives = json.loads((metadata/'archives.json').read_text())
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    list(pool.map(download,archives.items()))
check({f.name for f in root.iterdir()}==wanted,'unexpected archive contents')
for name, sha in sums.items():
    check(digest(root/name)==sha, name)
    sidecar = (root/(name+'.sha256')).read_text().split()
    check(sidecar == ([sha,name] if android else [sha]), name+'.sha256')
shutil.copyfile(metadata/'SHA256SUMS',root/'SHA256SUMS')
if not android:
    shutil.copyfile(metadata/'latest.yml',root/'latest.yml')
body=(metadata/'notes.md').read_text().strip()
files = sorted(p.name for p in root.iterdir())
hashes = {n:'sha256:'+digest(root/n) for n in files}
title = 'GlonetX ' + ('Android ' if android else 'Desktop ') + tag.lstrip('v')
matching=[r for r in api(base+'/releases?per_page=100') if r['tag_name']==tag]
if matching:
    release, = matching
    check(release['draft'] and release['target_commitish']==source and release['name']==title and
          release['body'].replace('\r','').strip()==body and release['author']['login']=='github-actions[bot]',
          'refuse to modify a different release')
else:
    release=api(base+'/releases','POST',tag_name=tag,target_commitish=source,name=title,body=body,draft=True,prerelease=False)
print('Draft',release['id'],flush=True)
existing={a['name']:a['digest'] for a in release['assets']}
check(all(hashes.get(k)==v for k,v in existing.items()),'existing upload mismatch')
for n in files:
    if n in existing:
        continue
    print('Uploading', n,flush=True)
    subprocess.run(['gh','release','upload',tag,str(root/n),'--repo',repo],check=True)
verify(True)
if not android and not check_tag('v'+tag,True):
    # Keep the CalVer source tag. Older manual updaters look up a numeric release.
    api(base+'/git/refs','POST',ref='refs/tags/v'+tag,sha=source)
check_tag(tag,False)
api(base+'/releases/'+str(release['id']),'PATCH',draft=False,prerelease=False,make_latest='true')
verify(False)
check(check_tag(tag,True),'release tag not found')
print(get_release()['html_url'])
