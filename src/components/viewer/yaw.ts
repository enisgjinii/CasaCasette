import { Euler, type Object3D } from 'three'

const euler = new Euler()

/** Heading about the vertical axis. `rotation.y` alone is wrong once the heading passes ±90°. */
export const yawOf = (object: Object3D): number => euler.setFromQuaternion(object.quaternion, 'YXZ').y
