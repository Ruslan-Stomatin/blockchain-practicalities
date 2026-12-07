// SPDX-License-Identifier: MIT
pragma solidity 0.8.34;

import {MultiSigWallet} from "../MultiSigWallet.sol";

contract RejectEther {
    receive() external payable { revert(); }
}

contract ReentrantOwner {
    MultiSigWallet public wallet;
    bool public reentrySucceeded;
    bytes public reentryError;

    function setWallet(MultiSigWallet target) external { wallet = target; }

    function prepareTransactions(address payable recipient) external {
        wallet.submitTransaction(payable(address(this)), 1);
        wallet.submitTransaction(recipient, 1);
        wallet.confirmTransaction(0);
        wallet.confirmTransaction(1);
    }

    function execute() external { wallet.executeTransaction(0); }

    receive() external payable {
        try wallet.executeTransaction(1) { reentrySucceeded = true; }
        catch (bytes memory reason) { reentryError = reason; }
    }
}
