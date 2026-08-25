# Projectile flight specifications

AX-CBT-003 `createProjectileFlight` owns finite position/velocity, gravity [0,100], radius (0,100], and lifetime (0,3600]. AX-CBT-004 `stepProjectileFlight` accepts delta (0,.25] and up to 4096 packed target spheres, integrates deterministically, performs swept segment/sphere testing, and returns exact frozen position, age, hit index/distance and expiry. AX-CBT-005 releases storage exactly once.
