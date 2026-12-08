"""Run with Blender in background mode, passing the extracted FBX directory and output path after --."""

import json
import math
import sys
from pathlib import Path

import bpy

source, output = map(Path, sys.argv[sys.argv.index("--") + 1:])
clips = {
    "idle": "Idle_relaxed",
    "walk": "Walk_forwards",
    "run": "Run_sprint",
    "talk": "Idle_talking",
    "interact": "Action_interact",
    "carry": "Walk_carrying",
    "crouchIdle": "Idle_crouching",
    "crouchWalk": "Walk_crouched_forwards",
    "takeoff": "Jump_take_off",
    "air": "Jump_in_the_air",
    "land": "Jump_landing",
}


def read_clip(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(path))
    scene = bpy.context.scene
    rig = next(obj for obj in scene.objects if obj.type == "ARMATURE")
    start, end = map(round, rig.animation_data.action.frame_range)

    def direction(a, b, side):
        bones = rig.pose.bones
        vector = rig.matrix_world.to_3x3() @ (bones[f"{b}_{side}"].head - bones[f"{a}_{side}"].head)
        return -vector.x, vector.z, -vector.y

    def pitch(vector):
        return math.atan2(-vector[2], -vector[1])

    frames = []
    for frame in range(start, end + 1):
        scene.frame_set(frame)
        angles = []
        for side in ("l", "r"):
            thigh = pitch(direction("thigh", "calf", side))
            shin = pitch(direction("calf", "foot", side))
            foot = direction("foot", "ball", side)
            foot_pitch = math.atan2(-foot[1], foot[2]) - .30
            arm = direction("upperarm", "lowerarm", side)
            shoulder = pitch(arm)
            forearm = pitch(direction("lowerarm", "hand", side))
            # The game rig uses local rotations on each successive rigid limb.
            angles.extend((thigh, shin-thigh, foot_pitch-shin, shoulder, forearm-shoulder,
                           math.atan2(arm[0], math.hypot(arm[1], arm[2]))))
        frames.append([round(math.atan2(math.sin(a), math.cos(a)), 4) for a in angles])
    return {"seconds": (end-start) / (scene.render.fps / scene.render.fps_base), "frames": frames}


motion = {name: read_clip(source / f"{file}.fbx") for name, file in clips.items()}
output.write_text("// KinemIQ / Quaternius CC0 motions, baked with tools/bake-motion.py.\nexport const motion=" +
                  json.dumps(motion, separators=(",", ":")) + ";\n", encoding="utf-8")
