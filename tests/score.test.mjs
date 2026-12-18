import test from 'node:test';
import assert from 'node:assert/strict';
import {score} from '../src/lib/score.ts';
for(const [e,s,n] of [[0,10000,100],[.1,10000,99.99],[37,10000,99.63],[5,250,98],[12,250,95.2],[1,1,0],[2,1,0]])
 test('error '+e+' scale '+s,()=>assert.equal(+score(e,s).toFixed(2),n));
test('invalid',()=>{for(const pair of [[NaN,1],[1,0],[-1,1],[1,Infinity]])assert.throws(()=>score(...pair),RangeError)});
