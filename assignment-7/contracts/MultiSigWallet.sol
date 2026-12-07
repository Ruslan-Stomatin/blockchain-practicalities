// SPDX-License-Identifier: MIT
pragma solidity 0.8.34;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract MultiSigWallet is ReentrancyGuard {
    struct Transaction {
        address payable recipient;
        uint256 amount;
        uint256 confirmationCount;
        bool executed;
    }

    address[] public owners;
    mapping(address => bool) public isOwner;
    uint256 public immutable requiredConfirmations;
    Transaction[] public transactions;
    mapping(uint256 => mapping(address => bool)) public confirmations;

    error InvalidOwners();
    error InvalidThreshold();
    error NotOwner();
    error InvalidTransaction();
    error AlreadyExecuted();
    error AlreadyConfirmed();
    error NotConfirmed();
    error NotEnoughConfirmations();
    error InsufficientBalance();
    error TransferFailed();

    event Deposit(address indexed sender, uint256 amount);
    event Submission(uint256 indexed transactionId, address indexed owner, address recipient, uint256 amount);
    event Confirmation(uint256 indexed transactionId, address indexed owner);
    event Revocation(uint256 indexed transactionId, address indexed owner);
    event Execution(uint256 indexed transactionId, address indexed owner);

    constructor(address[] memory initialOwners, uint256 threshold) {
        if (initialOwners.length == 0) revert InvalidOwners();
        if (threshold == 0 || threshold > initialOwners.length) revert InvalidThreshold();
        for (uint256 index = 0; index < initialOwners.length; index++) {
            address owner = initialOwners[index];
            if (owner == address(0) || isOwner[owner]) revert InvalidOwners();
            isOwner[owner] = true;
            owners.push(owner);
        }
        requiredConfirmations = threshold;
    }

    modifier onlyOwner() {
        if (!isOwner[msg.sender]) revert NotOwner();
        _;
    }

    modifier pendingTransaction(uint256 transactionId) {
        if (transactionId >= transactions.length) revert InvalidTransaction();
        if (transactions[transactionId].executed) revert AlreadyExecuted();
        _;
    }

    receive() external payable {
        emit Deposit(msg.sender, msg.value);
    }

    function submitTransaction(address payable recipient, uint256 amount)
        external onlyOwner returns (uint256 transactionId)
    {
        if (recipient == address(0) || recipient == address(this) || amount == 0) {
            revert InvalidTransaction();
        }
        transactionId = transactions.length;
        transactions.push(Transaction(recipient, amount, 0, false));
        emit Submission(transactionId, msg.sender, recipient, amount);
    }

    function confirmTransaction(uint256 transactionId)
        external onlyOwner pendingTransaction(transactionId)
    {
        if (confirmations[transactionId][msg.sender]) revert AlreadyConfirmed();
        confirmations[transactionId][msg.sender] = true;
        transactions[transactionId].confirmationCount++;
        emit Confirmation(transactionId, msg.sender);
    }

    function revokeConfirmation(uint256 transactionId)
        external onlyOwner pendingTransaction(transactionId)
    {
        if (!confirmations[transactionId][msg.sender]) revert NotConfirmed();
        confirmations[transactionId][msg.sender] = false;
        transactions[transactionId].confirmationCount--;
        emit Revocation(transactionId, msg.sender);
    }

    function executeTransaction(uint256 transactionId)
        external onlyOwner pendingTransaction(transactionId) nonReentrant
    {
        Transaction storage transaction = transactions[transactionId];
        if (transaction.confirmationCount < requiredConfirmations) revert NotEnoughConfirmations();
        if (address(this).balance < transaction.amount) revert InsufficientBalance();
        transaction.executed = true;
        (bool success, ) = transaction.recipient.call{value: transaction.amount}("");
        if (!success) revert TransferFailed();
        emit Execution(transactionId, msg.sender);
    }

    function getTransactionCount() external view returns (uint256) {
        return transactions.length;
    }
}
