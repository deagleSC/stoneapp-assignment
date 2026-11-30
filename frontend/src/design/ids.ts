/** Short random id for legs, pieces and cutouts. Only needs to be unique within one design. */
export const newId = () => Math.random().toString(36).slice(2, 10);
