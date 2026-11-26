// SPDX-License-Identifier: MIT
pragma solidity 0.8.34;

import {Test} from "forge-std/Test.sol";
import {Greeter} from "./Greeter.sol";

contract GreeterTest is Test {
    function test_GreetingContainsConstructorName() public {
        Greeter greeter = new Greeter("Ruslan");
        assertEq(greeter.greet(), "Hello, Ruslan!");
    }
}
