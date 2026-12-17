#!/bin/sh
# Run from the repository root after Render takes. Optional arguments select takes.
set -eu
if [ "$#" -eq 0 ]; then set -- pipette jam probe recall; fi
for name do
    case "$name" in
        pipette) poster=0807 ;;
        jam)     poster=0381 ;;
        probe)   poster=0232 ;;
        recall)  poster=0045 ;;
        *) echo "Unknown take $name" >&2; exit 1 ;;
    esac
    input=".local/takes/video/$name"
    out="media/agent/$name"
    count=$(node --input-type=module - "$name" <<'JS'
import {readFileSync} from 'node:fs'
import {timeline} from './tools/reels/timeline.mjs'
const id=process.argv[2]
const {events}=JSON.parse(readFileSync('media/agent/takes/'+id+'.json'))
console.log(timeline(id,(events.at(-1).tick-events[0].tick)/500).length)
JS
    )
    test "$(find "$input" -name '*.jpg' | wc -l)" -eq "$count"
    encode() {
        size=$1 quality=$2 interval=$3 suffix=$4
        ffmpeg -loglevel error -nostdin -y -xerror -framerate 25 -i "$input/%04d.jpg" \
            -vf "scale=$size:flags=lanczos:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p" \
            -c:v libx264 -preset slow -crf "$quality" -g "$interval" -movflags +faststart -an \
            -color_primaries bt709 -color_trc bt709 -colorspace bt709 "$input/run.mp4"
        frames=$(ffprobe -loglevel error -show_entries stream=nb_frames -of default=nw=1:nk=1 "$input/run.mp4")
        test "$frames" -eq "$count"
        mv "$input/run.mp4" "${out}${suffix}.mp4"
    }
    encode 1600:900 21 125 ''
    encode 960:540 20 125 -mobile
    ffmpeg -loglevel error -nostdin -y -i "$input/$poster.jpg" -vf scale=1280:720:flags=lanczos -q:v 2 "$out.jpg"
    ffmpeg -loglevel error -nostdin -y -i "$input/$poster.jpg" -vf 'crop=1344:756:128:0,scale=384:216:flags=lanczos' -q:v 3 "$out-thumb.jpg"
    echo "$name $count frames"
done
