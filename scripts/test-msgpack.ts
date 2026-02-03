import { encode } from '@msgpack/msgpack';

// Test how different values are encoded
const action = {
  type: 'order',
  orders: [{
    a: 4,
    b: true,
    p: '2400.00',
    s: '0.0100',
    r: false,
    t: { limit: { tif: 'Gtc' } },
  }],
  grouping: 'na',
};

console.log('Action:', JSON.stringify(action));

// Try with different options
const packed = encode(action);
console.log('\nDefault encode hex:', Buffer.from(packed).toString('hex'));
console.log('Default encode length:', packed.length);

// Try encoding with specific options (to match Python's msgpack)
const packed2 = encode(action, { sortKeys: true });
console.log('\nWith sortKeys hex:', Buffer.from(packed2).toString('hex'));

// Compare with Python output (we need to run Python to see what it produces)
// For now, let's decode and re-encode to check structure
import { decode } from '@msgpack/msgpack';
const decoded = decode(packed);
console.log('\nDecoded:', JSON.stringify(decoded));
