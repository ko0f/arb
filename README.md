# Multi-DEX Arbitrage Smart Contract

A Solidity smart contract for executing arbitrage trades across multiple decentralized exchanges (DEXs) including Uniswap V2-compatible protocols and Sovryn.

## Features

- **Multi-DEX Support**: Trade across Uniswap V2-compatible DEXs and Sovryn
- **Access Control**: Owner-managed whitelist for authorized traders
- **Native Token Support**: Handles both ERC20 tokens and native tokens (ETH/RBTC)
- **Gas Optimized**: Optimized for minimal gas consumption
- **Profit Protection**: Built-in checks to ensure profitable trades
- **Emergency Functions**: Owner can withdraw stuck tokens

## Contract Architecture

The main `Arbitrage` contract supports:

1. **Basic Arbitrage**: Execute multi-hop trades across different DEXs
2. **Blindex Integration**: Special function for minting stable tokens and swapping
3. **Access Control**: Whitelist-based permission system
4. **Emergency Recovery**: Functions to recover stuck funds

## Supported DEX Types

- **Type 0**: Uniswap V2 compatible routers
- **Type 1**: Sovryn swap network

## Getting Started

### Prerequisites

- Node.js >= 14
- Hardhat
- A wallet with funds for deployment

### Installation

```bash
npm install
```

### Configuration

1. Copy `.env.example` to `.env` (create if needed)
2. Add your private key:
```
PRIVATE_KEY=your_private_key_here
```

### Compilation

```bash
npx hardhat compile
```

### Testing

```bash
npx hardhat test
```

### Deployment

Deploy to local network:
```bash
npx hardhat run scripts/deploy-arbitrage.js --network localhost
```

Deploy to testnet/mainnet:
```bash
npx hardhat run scripts/deploy-arbitrage.js --network rsk
```

## Usage

### Basic Arbitrage

The main function for arbitrage is `swap()`:

```solidity
function swap(
    address[] calldata tokens,     // Token addresses in trade path
    uint256[] calldata amounts,    // Amounts for each step
    address[] calldata routers,    // Router addresses
    uint256[] calldata routerType, // Router types (0=Uniswap, 1=Sovryn)
    uint256 deadline              // Transaction deadline
) payable external
```

### Access Management

Only whitelisted addresses can execute trades. The owner can manage the whitelist:

```solidity
function addUser(address user) external      // Add user to whitelist
function removeUser(address user) external   // Remove user from whitelist
```

### Emergency Functions

The owner can recover stuck tokens:

```solidity
function withdraw(address token) external    // Withdraw ERC20 tokens
function withdrawETH() external payable      // Withdraw native tokens
```

## Security Considerations

- All trading functions are restricted to whitelisted addresses
- Built-in profit checks prevent unprofitable trades (unless bypassed with special deadline)
- Owner cannot be removed from whitelist
- Emergency withdrawal functions for stuck funds

## License

MIT License - see LICENSE file for details

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## Disclaimer

This software is provided as-is. Use at your own risk. Always test thoroughly on testnets before mainnet deployment.