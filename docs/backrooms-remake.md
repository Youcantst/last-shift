# Backrooms remake checkpoint

All ten layouts use the district definitions in `public/expedition/architecture.mjs`. The grid still indexes streaming, spawn coordinates and feature IDs. Older version-1 checkpoints keep their inventory and level. If a checkpoint intersects new architecture, it uses the safe center of its room when possible, then the level entrance.

`backrooms-comparison.jpg` compares the same entrance position and camera orientation in baseline `0b37189` and the remake. Each pair was captured in Chromium. The layout test is `node --test tests/expedition-layout.test.mjs`. Asset sources and licenses are in `public/expedition/archive/CREDITS.md`.

The renderer uses Rapier for deceased player bodies, with 13 articulated bodies, colliders from streamed boxes and sampled floor heights, CCD and sleeping. The legacy model remains for existing NPC variants and scripted dragged bodies. Next, bind enemy-specific rigs and their animations to the same death pipeline, verify mixed terrain and furniture collisions, and add angular constraints for the remaining spherical joints.

The current first-person hands and weapons still use the original meshes. Replace with a finger-rigged arm and an articulated pump-action game model, including equip, fire, reload, holster, and per-item interaction clips. Sketchfab candidates Rigged FPS Arms (`6b1cde4746774b7893513f84cac7a866`) and Mossberg500 Shotgun (`5ae38a34bfed4c91a3dbe78aaea51790`) return HTTP 401 on their asset download endpoints, and their rig/mesh contents have not been verified. Quaternius Ultimate Monsters is a CC0 model source. The independently available CreepCreature GLB had embedded bones and clips but no verified redistribution license, so it is excluded.

The recorded set covers footsteps, water, shotgun fire and shell/rack sounds. Remaining sound work includes distinct firearm recordings for the other guns, voice, breath, clothing and per-location ambience. Water shading uses animated textures and environment reflections; geometrically accurate reflections and ripples are pending. The reference image quality remains the target.

Render returned HTTP 503 with the Service Suspended page. GitHub is the source of the Windows build; external access requires a reachable running Node.js service.
