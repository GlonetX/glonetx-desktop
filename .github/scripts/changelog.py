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
    lines = re.findall(r'(?m)^[-*+] +(.+)$', re.sub(r'(?s)<!--.*?-->', '', body))
    return {line.strip() for line in lines if line.strip()}


def entry(rev, value):
    sections = re.split(r'(?m)^##[ \t]+', blob(rev, LOG))[1:]
    if not sections:
        raise ValueError(f'add a ## {value} section to {LOG}')
    heading, _, body = sections[0].partition('\n')
    if not re.fullmatch(rf'(?:{re.escape(value)}|\[{re.escape(value)}\])(?:[ （(].*)?', heading):
        raise ValueError(f'first heading in {LOG} must match {value}')
    placeholder = re.compile(
        r'(?i)v?\d+|[\W_]|version|bump|update|release|changelog|to(?:do)?|tbd|fixme|'
        r'待补充|待填写|版本号?|更新|升级|发布|调整|变更|提升|递增|至|到|修复|优化'
    )
    if not any(placeholder.sub('', line) for line in bullets(body)):
        raise ValueError(f'{LOG} requires a bullet explaining what changed')
    return '## ' + sections[0].strip(), sections[1:]


def check(rev, parent):
    value = version(rev)
    current, history = entry(rev, value)
    if parent:
        previous = version(parent)
        if number(value) <= number(previous):
            raise ValueError(f'version must increase from {previous}, got {value}')
        if exists(f'{parent}:{LOG}'):
            old, _ = entry(parent, previous)
            if not history or history[0].splitlines()[0] != old.splitlines()[0][3:]:
                raise ValueError(f'keep the previous {previous} section below {value}')
            if not (bullets(current) - bullets(old)):
                raise ValueError('describe the new changes instead of copying the previous entry')
    print(f'{rev[:10] or "index"}  {value}  {LOG} OK')


def check_range(base, head):
    # A new branch has no "before" SHA. Follow its first-parent chain back to
    # the common base and ignore only history predating this check.
    head = git('rev-parse', '--verify', '--end-of-options', head + '^{commit}')
    if not base or not base.strip('0'):
        remote = 'origin/' + os.environ.get('DEFAULT_BRANCH', 'HEAD')
        base = git('merge-base', remote, head) if exists(remote) else head + '^'
        if base == head:
            base = head + '^'
    base = git('rev-parse', '--verify', '--end-of-options', base + '^{commit}')
    commits = git('rev-list', '--first-parent', '--reverse', f'{base}..{head}').splitlines()
    active = exists(f'{base}:{POLICY}')
    for rev in commits or [head]:
        present = exists(f'{rev}:{POLICY}')
        active = active or present
        if active or rev == head:
            if not present:
                raise ValueError(f'{rev[:10]} removes the commit check')
            check(rev, rev + '^')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument('--staged', action='store_true')
    action.add_argument('--base')
    action.add_argument('--version', action='store_true')
    action.add_argument('--notes', action='store_true')
    parser.add_argument('--head', default='HEAD')
    parser.add_argument('--since', help='include all entries newer than this release')
    args = parser.parse_args()
    if args.staged:
        check('', 'HEAD' if exists('HEAD') else None)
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
        print(value if args.version else notes)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, subprocess.CalledProcessError) as exc:
        sys.exit(f'ChangeLog check failed: {exc}')
