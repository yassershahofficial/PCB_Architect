from __future__ import annotations
from typing import Protocol, Dict, Any
import asyncio


class LLMProvider(Protocol):
    async def parse_requirements(self, prompt: str) -> Dict[str, Any]:
        ...


class LocalStubLLM:
    async def parse_requirements(self, prompt: str) -> Dict[str, Any]:
        # Simulate NLP parsing latency
        await asyncio.sleep(0.2)
        # Very rough structure; replace with real local model integration
        return {
            "rawPrompt": prompt,
            "mcu": "ESP32",
            "modules": ["DHT22", "OLED_0.96", "MotorDriver_L9110"],
            "power": {"input": "USB-C", "voltage": "5V"},
            "board": {"min_mm": [60, 40], "max_mm": [120, 80], "layers": 2},
        }


