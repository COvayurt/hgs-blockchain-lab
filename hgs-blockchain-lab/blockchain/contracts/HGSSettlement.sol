// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @notice Educational integer-kurus ledger. No token, Ether payment or bank transfer.
contract HGSSettlement is AccessControl {
    bytes32 public constant OPERATOR_ROLE = keccak256("OPERATOR_ROLE");
    bytes32 public constant PTT_ROLE = keccak256("PTT_ROLE");
    uint256 public constant COMMISSION_BPS = 200;
    uint256 public constant BPS_DENOMINATOR = 10000;
    uint256 public constant MAX_AMOUNT = type(uint256).max / BPS_DENOMINATOR;

    enum Status { NONE, REGISTERED, COLLECTED, DISTRIBUTED, SETTLED }
    struct CustomerConfig { bytes32 id; uint256 balanceKurus; }
    struct OperatorConfig { bytes32 id; address signer; }
    struct RouteConfig { bytes32 id; bytes32 operatorId; uint256 amountKurus; }
    struct Route { bytes32 operatorId; uint256 amountKurus; }
    struct Passage {
        bytes32 customerId;
        bytes32 routeId;
        bytes32 operatorId;
        uint256 amountKurus;
        uint256 commissionKurus;
        Status status;
        uint256 registeredAt;
    }

    address public immutable pttSigner;
    uint256 public immutable initialTotalKurus;
    uint256 public totalCustomerBalances;
    uint256 public pendingDistributionKurus;
    uint256 public totalOperatorBalances;
    uint256 private pttCommissionKurus;
    uint256 public passageCount;
    mapping(bytes32 => bool) public customerExists;
    mapping(bytes32 => uint256) private customerBalances;
    mapping(bytes32 => address) public operatorSigners;
    mapping(bytes32 => uint256) private operatorBalances;
    mapping(address => bytes32) private operatorBySigner;
    mapping(bytes32 => Route) private routes;
    mapping(bytes32 => Passage) private passages;

    error InvalidConfiguration();
    error InvalidAmount();
    error UnknownCustomer();
    error UnknownOperator();
    error UnknownRoute();
    error UnknownPassage();
    error DuplicatePassage();
    error InvalidState(Status actual, Status expected);
    error InsufficientBalance();
    error WrongOperator();
    error WrongPTT();

    event PassageRegistered(bytes32 indexed passageId, bytes32 indexed customerId, bytes32 indexed operatorId, bytes32 routeId, uint256 amountKurus);
    event TollCollected(bytes32 indexed passageId, bytes32 indexed customerId, uint256 amountKurus, uint256 remainingBalanceKurus);
    event RevenueDistributed(bytes32 indexed passageId, bytes32 indexed operatorId, uint256 grossKurus, uint256 commissionKurus, uint256 netKurus);
    event ReceiptConfirmed(bytes32 indexed passageId, bytes32 indexed operatorId);

    constructor(address admin, address ptt, CustomerConfig[] memory customers, OperatorConfig[] memory operators, RouteConfig[] memory tariffs) {
        if (admin == address(0) || ptt == address(0) || admin == ptt || customers.length == 0 || operators.length == 0) revert InvalidConfiguration();
        pttSigner = ptt;
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(PTT_ROLE, ptt);
        for (uint256 i; i < operators.length; ++i) {
            OperatorConfig memory op = operators[i];
            if (op.id == bytes32(0) || op.signer == address(0) || op.signer == admin || op.signer == ptt || operatorSigners[op.id] != address(0) || operatorBySigner[op.signer] != bytes32(0)) revert InvalidConfiguration();
            operatorSigners[op.id] = op.signer;
            operatorBySigner[op.signer] = op.id;
            _grantRole(OPERATOR_ROLE, op.signer);
        }
        uint256 total;
        for (uint256 i; i < customers.length; ++i) {
            CustomerConfig memory customer = customers[i];
            if (customer.id == bytes32(0) || customerExists[customer.id]) revert InvalidConfiguration();
            if (customer.balanceKurus > MAX_AMOUNT) revert InvalidAmount();
            customerExists[customer.id] = true;
            customerBalances[customer.id] = customer.balanceKurus;
            total += customer.balanceKurus;
        }
        initialTotalKurus = total;
        totalCustomerBalances = total;
        for (uint256 i; i < tariffs.length; ++i) {
            RouteConfig memory tariff = tariffs[i];
            if (tariff.id == bytes32(0) || routes[tariff.id].amountKurus != 0) revert InvalidConfiguration();
            if (operatorSigners[tariff.operatorId] == address(0)) revert UnknownOperator();
            if (tariff.amountKurus == 0 || tariff.amountKurus > MAX_AMOUNT) revert InvalidAmount();
            routes[tariff.id] = Route(tariff.operatorId, tariff.amountKurus);
        }
    }

    modifier onlyPTT() {
        _checkRole(PTT_ROLE);
        if (msg.sender != pttSigner) revert WrongPTT();
        _;
    }

    function registerPassage(bytes32 passageId, bytes32 customerId, bytes32 routeId) external onlyRole(OPERATOR_ROLE) {
        if (passageId == bytes32(0)) revert InvalidConfiguration();
        if (passages[passageId].status != Status.NONE) revert DuplicatePassage();
        if (!customerExists[customerId]) revert UnknownCustomer();
        Route memory route = getRoute(routeId);
        if (operatorSigners[route.operatorId] != msg.sender) revert WrongOperator();
        uint256 commission = route.amountKurus * COMMISSION_BPS / BPS_DENOMINATOR;
        passages[passageId] = Passage(customerId, routeId, route.operatorId, route.amountKurus, commission, Status.REGISTERED, block.timestamp);
        ++passageCount;
        emit PassageRegistered(passageId, customerId, route.operatorId, routeId, route.amountKurus);
    }

    function collectToll(bytes32 passageId) external onlyPTT {
        Passage storage passage = atState(passageId, Status.REGISTERED);
        if (customerBalances[passage.customerId] < passage.amountKurus) revert InsufficientBalance();
        customerBalances[passage.customerId] -= passage.amountKurus;
        totalCustomerBalances -= passage.amountKurus;
        pendingDistributionKurus += passage.amountKurus;
        passage.status = Status.COLLECTED;
        emit TollCollected(passageId, passage.customerId, passage.amountKurus, customerBalances[passage.customerId]);
    }

    function distributeRevenue(bytes32 passageId) external onlyPTT {
        Passage storage passage = atState(passageId, Status.COLLECTED);
        uint256 net = passage.amountKurus - passage.commissionKurus;
        pendingDistributionKurus -= passage.amountKurus;
        operatorBalances[passage.operatorId] += net;
        totalOperatorBalances += net;
        pttCommissionKurus += passage.commissionKurus;
        passage.status = Status.DISTRIBUTED;
        emit RevenueDistributed(passageId, passage.operatorId, passage.amountKurus, passage.commissionKurus, net);
    }

    function confirmReceipt(bytes32 passageId) external onlyRole(OPERATOR_ROLE) {
        Passage storage passage = atState(passageId, Status.DISTRIBUTED);
        if (operatorSigners[passage.operatorId] != msg.sender) revert WrongOperator();
        passage.status = Status.SETTLED;
        emit ReceiptConfirmed(passageId, passage.operatorId);
    }

    function getPassage(bytes32 passageId) external view returns (Passage memory) {
        if (passages[passageId].status == Status.NONE) revert UnknownPassage();
        return passages[passageId];
    }

    function getRoute(bytes32 routeId) public view returns (Route memory) {
        if (routes[routeId].amountKurus == 0) revert UnknownRoute();
        return routes[routeId];
    }

    function getCustomerBalance(bytes32 customerId) external view returns (uint256) {
        if (!customerExists[customerId]) revert UnknownCustomer();
        return customerBalances[customerId];
    }

    function getOperatorBalance(bytes32 operatorId) external view returns (uint256) {
        if (operatorSigners[operatorId] == address(0)) revert UnknownOperator();
        return operatorBalances[operatorId];
    }

    function getPTTCommissionBalance() external view returns (uint256) { return pttCommissionKurus; }

    function getAccountingTotals() external view returns (uint256 initial, uint256 customers, uint256 pending, uint256 operators, uint256 commission) {
        return (initialTotalKurus, totalCustomerBalances, pendingDistributionKurus, totalOperatorBalances, pttCommissionKurus);
    }

    function atState(bytes32 passageId, Status expected) private view returns (Passage storage passage) {
        passage = passages[passageId];
        if (passage.status == Status.NONE) revert UnknownPassage();
        if (passage.status != expected) revert InvalidState(passage.status, expected);
    }
}
