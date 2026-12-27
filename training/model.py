"""Compact residual + self-attention policy/value network for NeuralChess."""
from __future__ import annotations

import torch
from torch import nn


class ResidualBlock(nn.Module):
    def __init__(self, channels: int) -> None:
        super().__init__()
        self.conv1 = nn.Conv2d(channels, channels, 3, padding=1, bias=False)
        self.norm1 = nn.BatchNorm2d(channels)
        self.conv2 = nn.Conv2d(channels, channels, 3, padding=1, bias=False)
        self.norm2 = nn.BatchNorm2d(channels)
        self.activation = nn.ReLU(inplace=True)

    def forward(self, value: torch.Tensor) -> torch.Tensor:
        residual = value
        value = self.activation(self.norm1(self.conv1(value)))
        value = self.norm2(self.conv2(value))
        return self.activation(value + residual)


class AttentionBlock(nn.Module):
    def __init__(self, width: int = 48, heads: int = 4, expansion: int = 2) -> None:
        super().__init__()
        self.width = width
        self.heads = heads
        self.head_width = width // heads
        self.norm1 = nn.LayerNorm(width)
        self.qkv = nn.Linear(width, width * 3)
        self.projection = nn.Linear(width, width)
        self.norm2 = nn.LayerNorm(width)
        self.mlp = nn.Sequential(
            nn.Linear(width, width * expansion),
            nn.GELU(),
            nn.Linear(width * expansion, width),
        )

    def forward(self, tokens: torch.Tensor) -> torch.Tensor:
        batch, count, _ = tokens.shape
        normalized = self.norm1(tokens)
        qkv = self.qkv(normalized).reshape(
            batch, count, 3, self.heads, self.head_width
        )
        query, key, value = qkv.permute(2, 0, 3, 1, 4).unbind(0)
        attention = torch.matmul(query, key.transpose(-2, -1))
        attention = torch.softmax(attention * (self.head_width ** -0.5), dim=-1)
        attended = torch.matmul(attention, value)
        attended = attended.transpose(1, 2).reshape(batch, count, self.width)
        tokens = tokens + self.projection(attended)
        return tokens + self.mlp(self.norm2(tokens))


class NeuralChessNet(nn.Module):
    """Input [B,18,8,8], outputs policy [B,20480] and value [B,1]."""

    def __init__(self, channels: int = 48, residual_blocks: int = 4) -> None:
        super().__init__()
        if channels % 4:
            raise ValueError("channels must be divisible by four attention heads")
        self.stem = nn.Sequential(
            nn.Conv2d(18, channels, 3, padding=1, bias=False),
            nn.BatchNorm2d(channels),
            nn.ReLU(inplace=True),
        )
        self.residual = nn.Sequential(
            *(ResidualBlock(channels) for _ in range(residual_blocks))
        )
        self.attention = nn.Sequential(
            AttentionBlock(channels),
            AttentionBlock(channels),
        )
        self.policy_head = nn.Conv2d(channels, 64 * 5, kernel_size=1)
        self.value_head = nn.Sequential(
            nn.Conv2d(channels, 1, kernel_size=1),
            nn.ReLU(inplace=True),
            nn.Flatten(),
            nn.Linear(64, 128),
            nn.ReLU(inplace=True),
            nn.Linear(128, 1),
            nn.Tanh(),
        )

    def forward(self, position: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        value = self.residual(self.stem(position))
        batch, channels, height, width = value.shape
        tokens = value.flatten(2).transpose(1, 2)
        tokens = self.attention(tokens)
        value = tokens.transpose(1, 2).reshape(batch, channels, height, width)
        policy = self.policy_head(value).permute(0, 2, 3, 1).reshape(batch, 20480)
        outcome = self.value_head(value)
        return policy, outcome
