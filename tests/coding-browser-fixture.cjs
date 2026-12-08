"use strict";
// Public synthetic fixture. The static smoke server never reads private content.
const tests=[
  {args:[2],expected:4},
  {args:[-4],expected:-8,hidden:true},
];
const python={kind:"function",entry:"fixture_double"};
module.exports={
  question:{
    prompt:"Return the input multiplied by two.",constraints:"Inputs are integers.",
    samples:[{input:"fixture_double(2)",output:"4"}],
    hintCount:3,sampleCount:1,evaluationCount:1,
    python:{starter:"def fixture_double(x):\n    return 0\n"},
    cpp:{starter:"#include <iostream>\nlong long fixture_double(long long x) { return 0; }",driver:true},
  },
  hints:{hints:["Think about addition.","Add x to itself.","Return 2*x."]},
  editorial:{editorial:"Doubling x is x plus x.",complexity:{time:"$O(1)$",space:"$O(1)$"},
    pythonSolution:"def fixture_double(x):\n    return x * 2\n",cppSolution:"long long fixture_double(long long x) { return 2*x; }"},
  sample:{python:{...python,tests:tests.slice(0,1)},checkCount:1,
    cppDriver:'int main(){bool ok=fixture_double(2)==4; std::cout<<(ok?"PASS 1":"FAIL 1")<<"\\n";return !ok;}'},
  evaluation:{python:{...python,tests},checkCount:2,
    cppDriver:'int main(){bool a=fixture_double(2)==4,b=fixture_double(-4)==-8;std::cout<<(a?"PASS 1":"FAIL 1")<<"\\n"<<(b?"PASS 2":"FAIL 2")<<"\\n";return !(a&&b);}'},
};
