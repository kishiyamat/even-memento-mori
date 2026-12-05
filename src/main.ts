import {
  CreateStartUpPageContainer,
  TextContainerProperty,
} from '@evenrealities/even_hub_sdk';
import { connectBridge } from './bridge';

const bridge = await connectBridge();
const status = new TextContainerProperty({
  xPosition: 0,
  yPosition: 0,
  width: 576,
  height: 288,
  borderWidth: 0,
  borderColor: 5,
  paddingLength: 4,
  containerID: 1,
  containerName: 'status',
  content: 'Memento Mori\nBridge ready',
  isEventCapture: 0,
});

const result = await bridge.createStartUpPageContainer(
  new CreateStartUpPageContainer({
    containerTotalNum: 1,
    textObject: [status],
  }),
);

if (result !== 0) console.error(`Startup page creation failed (${result})`);
