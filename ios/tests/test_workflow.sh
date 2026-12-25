#!/usr/bin/env bash
# .github/workflows/ios.yml reads as YAML, and is wired to the scripts as it should be.
. "$(dirname "$0")/lib.sh"

for script in "$REPO_ROOT"/ios/*.sh "$REPO_ROOT"/ios/tests/*.sh; do
  check "bash reads ${script#"$REPO_ROOT"/}" yes "$(bash -n "$script" && echo yes || echo no)"
done

APP_PATHS="$(bash "$REPO_ROOT/ios/decide.sh" --paths)" ruby -ryaml - "$REPO_ROOT" <<'RUBY' || failures=$((failures + 1))
root = ARGV[0]
flow = YAML.load_file(File.join(root, '.github/workflows/ios.yml'))
$bad = 0
def check(what, ok)
  puts "  #{ok ? 'ok   ' : 'FAIL '} #{what}"
  $bad += 1 unless ok
end

on = flow['on'] || flow[true]    # YAML 1.1 reads the word "on" as true
paths = ENV['APP_PATHS'].split.map { |p| File.directory?(File.join(root, p)) ? "#{p}/**" : p }.sort
check 'pushes to main only', on['push']['branches'] == ['main']
check 'push paths are those of ios/decide.sh', on['push']['paths'].sort == paths
check 'pull request paths are the same', on['pull_request']['paths'].sort == paths
check 'can be run by hand', on.key?('workflow_dispatch')

jobs = flow['jobs']
check 'read-only unless a job says more', flow['permissions'] == { 'contents' => 'read' }
writers = jobs.select { |_, job| (job['permissions'] || {}).value?('write') }.keys
check 'only the release job may write', writers == ['release']
steps = jobs.values.flat_map { |job| job['steps'] }
check 'only actions/* actions', steps.map { |s| s['uses'] }.compact.all? { |u| u.start_with?('actions/') }
scripts = steps.map { |s| s['run'] }.compact
check 'nothing from GitHub is pasted into a script', scripts.none? { |s| s.include?('${{') }
named = scripts.join("\n").scan(%r{ios/[\w/.-]+\.sh})
check 'every script named is there', !named.empty? && named.all? { |f| File.file?(File.join(root, f)) }

first = jobs['check']['steps']
tests = first.index { |s| s['run'].to_s.include?('ios/tests/run.sh') }
gate = first.index { |s| s['id'] == 'gate' }
check 'the tests run before the gate', !tests.nil? && !gate.nil? && tests < gate
check 'a failing test stops the run', !first[tests].key?('continue-on-error') && !first[gate].key?('if')
check 'the gate is given what it reads', %w[GH_TOKEN EVENT REF BEFORE AFTER REPO].all? { |k| first[gate]['env'].key?(k) }
check 'the gate sees the history', first.first['with']['fetch-depth'] == 0
check 'the answers of the gate are handed on',
      %w[build publish replace version].all? { |k| jobs['check']['outputs'][k] == "${{ steps.gate.outputs.#{k} }}" }

build = jobs['ipa']
check 'the build waits for tests and gate', build['needs'] == 'check' && build['if'] == "needs.check.outputs.build == 'true'"
attach = build['steps'].index { |s| s.dig('with', 'path') == 'dist/*.ipa' }
check 'the .ipa is attached after every build, before the launch check',
      !attach.nil? && !build['steps'][attach].key?('if') &&
      attach < build['steps'].index { |s| s['run'].to_s.include?('ios/smoke.sh') }

release = jobs['release']
check 'the release waits for the build and the gate',
      release['needs'].sort == %w[check ipa] && release['if'] == "needs.check.outputs.publish == 'true'"
env = release['steps'].find { |s| s['run'].to_s.include?('ios/publish.sh') }['env']
check 'replacing is allowed only as the gate says', env['REPLACE'] == '${{ needs.check.outputs.replace }}'
exit($bad.zero? ? 0 : 1)
RUBY

finish
