#!/bin/bash
# laco.sh entrada saida bitrate : corrige a cor, emenda o fim no começo e comprime (132 quadros -> 108)
G="eq=contrast=1.04:saturation=0.96,colorbalance=rs=-0.035:bs=0.035:rm=0.012:bm=-0.012:rh=0.035:gh=0.01:bh=-0.035,curves=all='0/0 0.22/0.195 0.5/0.503 0.78/0.80 1/1'"
ffmpeg -y -v error -i "$1" -filter_complex "[0:v]$G,hqdn3d=1.5:1.2:5:4,split[a][b];[a]trim=start_frame=24:end_frame=132,setpts=PTS-STARTPTS[corpo];[b]trim=start_frame=0:end_frame=24,setpts=PTS-STARTPTS[ini];[corpo][ini]xfade=transition=fade:duration=1:offset=3.5,format=yuv420p[v]" -map "[v]" -r 24 -c:v libx264 -preset veryfast -crf "$3" -profile:v high -pix_fmt yuv420p -g 24 -an -movflags +faststart "$2"
ffprobe -v error -count_packets -show_entries stream=nb_read_packets,width,height -of csv=p=0 "$2"; ls -la "$2" | awk '{print int($5/1024)" KB"}'
