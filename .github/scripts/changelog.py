"""Check the staged commit, a push/PR range or a release without third-party packages."""
import argparse
import os
import json
import re
import subprocess
import sys

LOG = 'ChangeLog.md'
POLICY = '.github/scripts/changelog.py'
CALVER = r'\d{2}\.(?:0?[1-9]|1[0-2])\.(?:0|[1-9]\d*)'


def git(*args):
    return subprocess.check_output(['git', *args], encoding='utf-8').strip()


def blob(rev, path):
    return git('show', f'{rev}:{path}')


def exists(obj):
    return subprocess.run(['git', 'cat-file', '-e', obj], stderr=subprocess.DEVNULL).returncode == 0


def version(rev):
    value = json.loads(blob(rev, 'package.json'))['version']
    if not re.fullmatch(CALVER, value):
        raise ValueError(f'invalid YY.MM.z version {value!r}')
    return value


def number(value):
    return tuple(map(int, value.split('.')))


def bullets(body):
    placeholder = re.compile(
        r'(?i)v?\d+|[\W_]|version|bump|update|release|changelog|to(?:do)?|tbd|fixme|'
        r'待补充|待填写|版本号?|更新|升级|发布|调整|变更|提升|递增|至|到|修复|优化'
    )
    lines = re.findall(r'(?m)^[-*+] +(.+)$', re.sub(r'(?s)<!--.*?-->', '', body))
    return {line.strip() for line in lines if placeholder.sub('', line)}


def sections(rev):
    return re.split(r'(?m)^##[ \t]+', blob(rev, LOG))[1:]


def heading_id(section):
    # Match the version even when a release date or a heading annotation changes.
    return re.split(r'[\s（(]', section, maxsplit=1)[0].strip('[]')


def keep_history(before, after):
    # A merge may add several versions at once. Allow corrections to old text,
    # but keep the existing sections in order, including their descriptions.
    remaining = iter(after)
    for old in before:
        key = heading_id(old)
        kept = next((s for s in remaining if heading_id(s) == key), None)
        if kept is None or (bullets(old) and not bullets(kept)):
            raise ValueError(f'keep the {key} section and its change notes in {LOG}')


def entry(rev, value):
    entries = sections(rev)
    if not entries:
        raise ValueError(f'add a ## {value} section to {LOG}')
    heading, _, body = entries[0].partition('\n')
    if not re.fullmatch(rf'(?:{re.escape(value)}|\[{re.escape(value)}\])(?:[ （(].*)?', heading):
        raise ValueError(f'first heading in {LOG} must match {value}')
    if any(heading_id(s) == value for s in entries[1:]):
        raise ValueError(f'duplicate {value} section in {LOG}')
    if not bullets(body):
        raise ValueError(f'{LOG} requires a bullet explaining what changed')
    return entries[0].strip(), entries[1:]


def check(rev, parent, merged=()):
    value = version(rev)
    current, history = entry(rev, value)
    if parent:
        previous = version(parent)
        if number(value) <= number(previous):
            raise ValueError(f'version must increase from {previous}, got {value}')
        if exists(f'{parent}:{LOG}'):
            old, earlier = entry(parent, previous)
            keep_history([old, *earlier], history)
            if not (bullets(current) - bullets(old)):
                raise ValueError('describe the new changes instead of copying the previous entry')
    for other in merged:
        if exists(f'{other}:{POLICY}'):
            keep_history(sections(other), [current, *history])
    print(f'{rev[:10] or "index"}  {value}  {LOG} OK')


def check_range(base, head):
    # A new branch has no "before" SHA. Start at the common base.
    head = git('rev-parse', '--verify', '--end-of-options', head + '^{commit}')
    if not base or not base.strip('0'):
        remote = 'origin/' + os.environ.get('DEFAULT_BRANCH', 'HEAD')
        base = git('merge-base', remote, head) if exists(remote) else head + '^'
        if base == head:
            base = head + '^'
    base = git('rev-parse', '--verify', '--end-of-options', base + '^{commit}')
    # Include side branches. The merge result must also retain their entries.
    commits = git('rev-list', '--parents', '--topo-order', '--reverse', f'{base}..{head}')
    active = exists(f'{base}:{POLICY}')
    for row in commits.splitlines() or [git('rev-list', '-1', '--parents', head)]:
        rev, *parents = row.split()
        present = exists(f'{rev}:{POLICY}')
        active = active or present
        if active or rev == head:
            if not present:
                raise ValueError(f'{rev[:10]} removes the commit check')
            check(rev, parents[0] if parents else None, parents[1:])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument('--staged', action='store_true')
    action.add_argument('--base')
    action.add_argument('--tip', action='store_true', help='check a shallow release checkout')
    action.add_argument('--version', action='store_true')
    action.add_argument('--notes', action='store_true')
    parser.add_argument('--head', default='HEAD')
    parser.add_argument('--since', help='include all entries newer than this release')
    args = parser.parse_args()
    if args.staged:
        check('', 'HEAD' if exists('HEAD') else None)
    elif args.tip:
        check(args.head, args.head + '^')
    elif args.base is not None:
        check_range(args.base, args.head)
    else:
        value = version(args.head)
        notes, history = entry(args.head, value)
        if args.since:
            previous = args.since.removeprefix('v')
            if not re.fullmatch(CALVER, previous) or number(previous) >= number(value):
                raise ValueError('expected an earlier release with a YY.MM.z version')
            for section in history:
                match = re.match(rf'\[?({CALVER})(?=[\] （(\n]|$)', section)
                if not match or number(match[1]) <= number(previous):
                    break
                notes += '\n\n## ' + section.strip()
        print(value if args.version else '## ' + notes)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, subprocess.CalledProcessError) as exc:
        sys.exit(f'ChangeLog check failed: {exc}')
