# Rigid center-of-mass body owner

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-PHY-085 `createRigidComBody` owns finite position/linear velocity, inverse mass
`[0,1e9]`, and one authentic rotational owner. AX-PHY-086 `applyRigidComImpulse`
applies a finite world impulse to linear velocity. AX-PHY-087 `stepRigidComBody`
integrates position at exactly 60 Hz and steps orientation. AX-PHY-088 snapshots
independent position/velocity plus rotational state. AX-PHY-089 destroys the COM
owner and, when requested at creation, its transferred rotational owner.

AX-PHY-090–093 provide copied state output, atomic linear velocity replacement,
authenticated borrowed rotation resolution, and atomic world point impulses.
