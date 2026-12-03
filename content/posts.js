"use strict";

const part1 = require("./posts-part1");
const part2 = require("./posts-part2");
const part3 = require("./posts-part3");
const part4 = require("./posts-part4");

const POSTS = Object.assign({}, part1, part2, part3, part4);

module.exports = { POSTS };
