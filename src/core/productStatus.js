// Explicit execution state for product objects. Display text never decides success.
export function productWarnings(value) {
  if (!value || typeof value !== 'object') return [];
  const descriptor = Object.getOwnPropertyDescriptor(value, 'warnings');
  if (!descriptor) return [];
  if (!descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, 'value') || !Array.isArray(descriptor.value)) throw new TypeError('Product warnings must be a data array');
  const source = descriptor.value, result = [];
  if (Object.getPrototypeOf(source) !== Array.prototype || Reflect.ownKeys(source).length !== source.length + 1) throw new TypeError('Product warnings must be a dense array');
  for (let index = 0; index < source.length; index++) {
    const item = Object.getOwnPropertyDescriptor(source, String(index));
    if (!item || !item.enumerable || !Object.prototype.hasOwnProperty.call(item, 'value') || typeof item.value !== 'string') throw new TypeError('Each product warning must be a string data property');
    result.push(item.value);
  }
  return result;
}

export function productExecutionStatus(value) {
  if (!value || typeof value !== 'object') return { status: 'ok', error: null };
  const own = key => Object.prototype.hasOwnProperty.call(value, key);
  const statuses = ['ok', 'error', 'cancelled', 'timeout', 'skipped'];
  // A domain JSON object such as {status:'active'} is not an execution envelope.
  if (!['text', 'files', 'bytes', 'json', 'error'].some(own) && !statuses.includes(value.status)) return { status: 'ok', error: null };
  let status = own('status') ? value.status : 'ok';
  if (!statuses.includes(status)) {
    return { status: 'error', error: { code: 'RESULT_STATUS', message: 'Invalid product status' } };
  }
  if (value.error && status === 'ok') status = 'error';
  if (status === 'ok') return { status, error: null };
  return { status, error: {
    code: typeof value.error?.code === 'string' ? value.error.code : 'RESULT_' + status.toUpperCase(),
    message: typeof value.error === 'string' ? value.error : typeof value.error?.message === 'string' ? value.error.message : 'Operation ' + status,
  } };
}
