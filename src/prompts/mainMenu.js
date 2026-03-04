import inquirer from 'inquirer';

export async function promptMainMenu() {
  const { testType } = await inquirer.prompt([
    {
      type: 'list',
      name: 'testType',
      message: 'Select load test type:',
      choices: [
        {
          name: 'Constant load     — fixed RPS for a set duration',
          value: 'constant',
        },
        {
          name: 'Ramp up/down      — gradually increase to peak, then ramp down',
          value: 'ramp',
        },
        {
          name: 'Spike test        — sudden burst of traffic, then recovery',
          value: 'spike',
        },
        {
          name: 'Step load         — staircase increases in concurrency over time',
          value: 'step',
        },
      ],
    },
  ]);
  return testType;
}
