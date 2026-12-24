#!/bin/sh
# Runs one of these scripts in Blender with a user folder of its own: the scripts reset Blender's preferences, and
# with the usual folder that makes Blender delete the Python libraries of whatever extensions are installed there.
#   sh src/street/bake/run.sh houses.py casa6 --samples 400
here=$(cd "$(dirname "$0")" && pwd -W 2>/dev/null || pwd)
script=$1; shift
export BLENDER_USER_RESOURCES="$here/../../../blender/aurora/perfil"
mkdir -p "$BLENDER_USER_RESOURCES"
exec "${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.2/blender.exe}" -b --factory-startup -P "$here/$script" -- "$@"
