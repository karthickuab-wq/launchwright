#!/bin/sh
# The Launchwright guard's start for Claude's plugin directory. The directory lets a plugin's hook
# run only a plain shell script named by its path in the plugin's folder (Dec 4), so this version's
# hooks/hooks.json runs this, and this runs the same guard as every other version: hooks/guard.mjs,
# with the tool call passed through on standard input and its exit code and message passed back.
# It uses no variable but CLAUDE_PLUGIN_ROOT, which Claude sets to the plugin's folder. A host that
# doesn't pass that variable on gets a plain message, not a missing-file error from node.
if test -z "$CLAUDE_PLUGIN_ROOT"; then
  echo "The Launchwright guard couldn't start: this app didn't pass on CLAUDE_PLUGIN_ROOT, the plugin's folder. The project's own guard in .claude/settings.json still runs." >&2
  exit 1
fi
exec node "$CLAUDE_PLUGIN_ROOT/hooks/guard.mjs"
