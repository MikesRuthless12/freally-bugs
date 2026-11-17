/** Props a test can move: a `$state` object, so a new value reaches the mounted piece. */
export function moving(initial) {
  const props = $state({ ...initial });
  return props;
}
