"use strict";
const improvePractice=require("./improve-practice.cjs");
const optimiseCoding=require("./optimise-coding.cjs");
const optimiseGames=require("./optimise-games.cjs");

module.exports=source=>improvePractice(optimiseCoding(optimiseGames(source)));
