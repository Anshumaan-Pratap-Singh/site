"use strict";
const improvePractice=require("./improve-practice.cjs");
const optimiseCoding=require("./optimise-coding.cjs");
const optimiseGames=require("./optimise-games.cjs");

const protectCoding=require("./protect-coding.cjs");

module.exports=source=>protectCoding(improvePractice(optimiseCoding(optimiseGames(source))));
